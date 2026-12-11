/*
 * 2026-12-10 (the audit's S2-02 (a)): the page-world submit watcher (page/submit-watch.ts) on BrassRing's Talent Gateway,
 * in a real browser (its answer is a page, read with the browser's own DOMParser): the application's final request,
 * answered with the confirmation page whose one hidden input#pagemetadata says so, is told as BrassRing's sign, by fetch
 * and by XMLHttpRequest, and nothing else of the page or the request leaves. No live capture of BrassRing's requests
 * exists: the bodies are built as the reference's own parser reads them (engine/src/core/brassring-submission-network.ts;
 * src/dom/submit-net-protocol.test.ts checks the same bodies against it).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BRASSRING_BODY_MAX, encodeNetSign, SUBMIT_NET_EVENT } from '../dom/submit-net-protocol';
import { deadline } from '../dom/time';
import { installSubmitWatch } from './submit-watch';

const PAGE = 'https://sjobs.brassring.com/TGnewUI/Search/home/HomeWithPreLoad?partnerid=25678&siteid=5275&PageType=JobDetails&jobid=4321';
const SUBMIT = 'https://sjobs.brassring.com/GQWeb/SaveAndNextPage?partnerid=25678&siteid=5275';
const PERSON = { FirstName: 'Alex', LastName: 'Rivera', Email: 'alex@example.com' };
const REQUEST = JSON.stringify({ serializedRequest: JSON.stringify({ Submit: true, PreviousPageType: 3, DraftMode: false,
  WBMode: 'False', GoingBack: false, Knockedout: '0', ClientID: '25678', SiteId: 5275, ReqId: '4321', ...PERSON }) });
const METADATA = { pagetype: '4', partnerid: '25678', siteid: '5275', reqid: '4321', knockedout: 0, wbpreview: false,
  wbpagepreview: false, viewSubmittedApplication: false, SubmissionFailedDueToDuplicateCheck: 'false',
  PartiallySubmittedDueToDuplicateCheck: false, isErrorPage: 'False', IsGeneralJobSubmission: false, AllJobsExpired: '',
  ExpiredJobsAndJobTitles: '', wotcError: null };

/** The page BrassRing answers with: its metadata in a hidden input (the value written as HTML writes an attribute),
 *  beside what the page shows the person. */
function pageWith(metadata: Record<string, unknown> = METADATA, input = (value: string) =>
  `<input type="hidden" id="pagemetadata" value="${value}">`): string {
  const value = JSON.stringify(metadata).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return `<!doctype html><html><body><h1>Thank you, ${PERSON.FirstName}</h1>${input(value)}</body></html>`;
}

/** A stand-in XMLHttpRequest the test answers (`answer`). */
class FakeXhr extends EventTarget {
  status = 0;
  responseURL = '';
  responseType: XMLHttpRequestResponseType = '';
  responseText = '';
  answer(status: number, responseURL: string, body: string): void {
    this.status = status;
    this.responseURL = responseURL;
    this.responseText = body;
    this.dispatchEvent(new Event('loadend'));
  }
}
(FakeXhr.prototype as unknown as { open: unknown }).open = function open() { /* the page's own */ };
(FakeXhr.prototype as unknown as { send: unknown }).send = function send() { /* the page's own */ };

const removers: Array<() => void> = [];
afterEach(() => {
  for (const remove of removers.splice(0)) remove();
});

/** A stand-in window at BrassRing's application page, with the browser's own DOMParser (or `parser`: 2026-12-10, the
 *  audit's review, C-8); `told`: each event's detail. */
function brassringPage(answer: () => Response, parser: typeof DOMParser = DOMParser) {
  const doc = new EventTarget();
  const told: unknown[] = [];
  doc.addEventListener(SUBMIT_NET_EVENT, (event) => told.push((event as CustomEvent<unknown>).detail));
  const ownFetch = vi.fn((..._args: unknown[]) => Promise.resolve(answer()));
  const view = { document: doc, location: { href: PAGE }, fetch: ownFetch, XMLHttpRequest: FakeXhr, CustomEvent, Request,
    DOMParser: parser, HTMLInputElement };
  removers.push(installSubmitWatch(view as unknown as Window & typeof globalThis, 'brassring', () => PAGE));
  return { view: view as unknown as { fetch: typeof fetch; XMLHttpRequest: typeof XMLHttpRequest }, told, ownFetch };
}

const settle = async () => {
  for (let turn = 0; turn < 6; turn += 1) await deadline(0);
};
const sent = encodeNetSign('brassring-submitted');

describe("the page-world watcher on BrassRing's Talent Gateway (S2-02 (a))", () => {
  it("tells the final request answered with its confirmation page, handing the page its own answer untouched", async () => {
    const { view, told, ownFetch } = brassringPage(() => new Response(pageWith(), { status: 200 }));
    const init = { method: 'POST', body: REQUEST };
    const response = await view.fetch(SUBMIT, init);
    expect(ownFetch.mock.calls[0]).toEqual([SUBMIT, init]);
    expect(response.bodyUsed).toBe(false);
    expect(await response.text()).toContain('Thank you, Alex');
    await settle();
    // The sign alone: nothing of the page, nothing of the request.
    expect(told).toEqual([sent]);
  });

  it('tells it by XMLHttpRequest too', async () => {
    const { view, told } = brassringPage(() => new Response(''));
    const xhr = new view.XMLHttpRequest() as unknown as FakeXhr & XMLHttpRequest;
    xhr.open('POST', SUBMIT);
    xhr.send(REQUEST);
    xhr.answer(200, SUBMIT, pageWith());
    await settle();
    expect(told).toEqual([sent]);
  });

  it("tells nothing for a page that is not the job's confirmation, a request that is not its Submit, or an answer "
    + 'too long', async () => {
    const answers = [
      pageWith({ ...METADATA, pagetype: '3' }),
      pageWith({ ...METADATA, SubmissionFailedDueToDuplicateCheck: true }),
      pageWith({ ...METADATA, reqid: '9' }),
      pageWith(METADATA, (value) => `<input type="text" id="pagemetadata" value="${value}">`),
      pageWith(METADATA, (value) => `<input type="hidden" id="pagemetadata" value="${value}">`.repeat(2)),
      '<html><body>Thank you</body></html>',
      `${pageWith()}<!--${'x'.repeat(BRASSRING_BODY_MAX)}-->`,
    ];
    for (const html of answers) {
      const { view, told } = brassringPage(() => new Response(html, { status: 200 }));
      await view.fetch(SUBMIT, { method: 'POST', body: REQUEST });
      await settle();
      expect(told, html.slice(0, 120)).toEqual([]);
    }
    const draft = REQUEST.replace('\\"DraftMode\\":false', '\\"DraftMode\\":true');
    expect(draft).not.toBe(REQUEST);
    for (const [address, init] of [[SUBMIT, { method: 'POST', body: draft }], [SUBMIT, { method: 'GET' }],
      ['https://sjobs.brassring.com/GQWeb/SaveAndNextPage?partnerid=1&siteid=5275', { method: 'POST', body: REQUEST }]] as const) {
      const { view, told } = brassringPage(() => new Response(pageWith(), { status: 200 }));
      await view.fetch(address, init);
      await settle();
      expect(told, `${init.method} ${address}`).toEqual([]);
    }
    const { view, told } = brassringPage(() => new Response(pageWith(), { status: 500 }));
    await view.fetch(SUBMIT, { method: 'POST', body: REQUEST });
    await settle();
    expect(told).toEqual([]);
  });
});

// 2026-12-10 (the audit's review, C-8): each step of BrassRing's questionnaire sends the same request as its Submit;
// the page each step is answered with is read only for the Submit's.
describe("the watcher reads BrassRing's answer for its Submit alone (the audit's review, C-8)", () => {
  /** A step before the Submit: the same request, whose body says no Submit. */
  const STEP = REQUEST.replace('\\"Submit\\":true', '\\"Submit\\":false').replace('\\"PreviousPageType\\":3',
    '\\"PreviousPageType\\":2');
  /** The browser's DOMParser, counting the pages it parses. */
  const parsing = () => {
    const parsed = { pages: 0 };
    class CountingParser extends DOMParser {
      override parseFromString(string: string, type: DOMParserSupportedType): Document {
        parsed.pages += 1;
        return super.parseFromString(string, type);
      }
    }
    return { parsed, parser: CountingParser };
  };

  it("drops fetch's copy of a step's answer unread, the page reading its own whole; the Submit's is read", async () => {
    expect(STEP).not.toBe(REQUEST);
    const { parsed, parser } = parsing();
    const copies: Array<{ read: () => unknown; cancel: () => unknown }> = [];
    const { view, told } = brassringPage(() => {
      const response = new Response(pageWith(), { status: 200 });
      const copy = response.clone();
      copies.push({ read: vi.spyOn(copy, 'text'), cancel: vi.spyOn(copy.body!, 'cancel') });
      vi.spyOn(response, 'clone').mockReturnValue(copy);
      return response;
    }, parser);
    const step = await view.fetch(SUBMIT, { method: 'POST', body: STEP });
    expect(await step.text()).toContain('Thank you, Alex');
    await settle();
    expect(copies[0]!.read).not.toHaveBeenCalled();
    expect(copies[0]!.cancel).toHaveBeenCalledTimes(1);
    expect(parsed.pages).toBe(0);
    expect(told).toEqual([]);
    await view.fetch(SUBMIT, { method: 'POST', body: REQUEST });
    await settle();
    expect(copies[1]!.read).toHaveBeenCalledTimes(1);
    expect(copies[1]!.cancel).not.toHaveBeenCalled();
    expect(parsed.pages).toBe(1);
    expect(told).toEqual([sent]);
  });

  it('waits on no XMLHttpRequest answer of a step; the Submit is waited on and told', async () => {
    const { parsed, parser } = parsing();
    const { view, told } = brassringPage(() => new Response(''), parser);
    const step = new view.XMLHttpRequest() as unknown as FakeXhr & XMLHttpRequest;
    const listens = vi.spyOn(step, 'addEventListener');
    step.open('POST', SUBMIT);
    step.send(STEP);
    expect(listens.mock.calls.map((call) => String(call[0]))).toEqual([]);
    step.answer(200, SUBMIT, pageWith());
    await settle();
    expect(parsed.pages).toBe(0);
    expect(told).toEqual([]);
    const submit = new view.XMLHttpRequest() as unknown as FakeXhr & XMLHttpRequest;
    submit.open('POST', SUBMIT);
    submit.send(REQUEST);
    submit.answer(200, SUBMIT, pageWith());
    await settle();
    expect(parsed.pages).toBe(1);
    expect(told).toEqual([sent]);
  });
});
