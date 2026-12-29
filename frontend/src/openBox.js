// A link to a folded box has to open it as well.
export function openBox(id) {
  const box = document.getElementById(id);
  if (box) box.open = true;
}
