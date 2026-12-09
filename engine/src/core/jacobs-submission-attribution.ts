export function getJacobsSuccessUrlJobId(url) {
  try {
    const parsedUrl = new URL(url);
    const jobIds = parsedUrl.searchParams.getAll("jobId");
    const jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (parsedUrl.origin !== "https://careers.jacobs.com" || parsedUrl.username || parsedUrl.password || parsedUrl.pathname !== "/en_US/careers/Success" || jobIds.length !== 1 || !/^[1-9]\d*$/.test(jobIds[0]) || jrIds.length !== 1 || !/^[a-f0-9]{24}$/.test(jrIds[0])) return null;
    return jrIds[0];
  } catch {
    return null;
  }
}
