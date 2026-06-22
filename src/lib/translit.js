const MAP = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
  и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
}

export function transliterate(text) {
  return text
    .toLowerCase()
    .split('')
    .map((char) => MAP[char] ?? char)
    .join('')
}

export function nameToSlug(name) {
  return transliterate(name.trim())
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
}

export function nameToLoginEmail(name) {
  const slug = nameToSlug(name)
  return `${slug || 'user'}@budget.local`
}
