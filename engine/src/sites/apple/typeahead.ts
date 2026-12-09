export function buildTypeaheadInputSteps(currentValue, targetValue) {
  const currentText = currentValue ?? "";
  const targetText = targetValue ?? "";
  const steps = [];
  if (currentText.length > 0) steps.push("");
  for (let i = 0; i < targetText.length; i++) steps.push(targetText.slice(0, i + 1));
  return steps.filter((step, index) => step !== steps[index - 1]);
}
