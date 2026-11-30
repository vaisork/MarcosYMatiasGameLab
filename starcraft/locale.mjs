export const LANGUAGE_KEY = 'starcraft-tmg-language';
export function readLanguage(storage) {
  try { return storage?.getItem(LANGUAGE_KEY) === 'en' ? 'en' : 'es'; } catch { return 'es'; }
}
export function saveLanguage(storage, language) {
  try { storage?.setItem(LANGUAGE_KEY, language); } catch { /* Language still works for this visit. */ }
}
export const escape = value => String(value ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const unitName = (u, es, lang) => lang === 'en' ? u.name : es.units[u.id].name;
export function portrait(u, es, lang, large = false) {
  return `<span class="portrait ${u.race}${large ? ' portrait-large' : ''}" aria-hidden="true"><span>${escape(unitName(u, es, lang)[0])}</span><img src="img/unidades/${u.id}.webp" alt=""></span>`;
}
export function handlePortraits(root) {
  root.querySelectorAll('.portrait img').forEach(img => {
    img.onerror = () => img.remove();
    if (img.complete && !img.naturalWidth) img.remove();
  });
}
