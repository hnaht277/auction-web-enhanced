/**
 * Normalize Vietnamese text for search: lowercase, remove accents, normalize đ/Đ.
 */
export function normalizeVietnamese(text) {
  return text.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove diacritics
    .replace(/đ/g, 'd').replace(/Đ/g, 'D'); // Vietnamese d
}

/**
 * Apply keyword search condition to a Knex query builder.
 * Searches in products.name, categories.name, and parent_category.name.
 * @param {object} builder - Knex where-callback builder
 * @param {string} keywords - Raw search keywords
 * @param {string} logic - 'and' or 'or'
 */
export function applySearchCondition(builder, keywords, logic) {
  const searchQuery = normalizeVietnamese(keywords);
  const words = searchQuery.split(/\s+/).filter(w => w.length > 0);

  if (logic === 'and') {
    words.forEach(word => {
      builder.where(function() {
        this.whereRaw(`LOWER(remove_accents(products.name)) LIKE ?`, [`%${word}%`])
          .orWhereRaw(`LOWER(remove_accents(categories.name)) LIKE ?`, [`%${word}%`])
          .orWhereRaw(`LOWER(remove_accents(parent_category.name)) LIKE ?`, [`%${word}%`]);
      });
    });
  } else {
    words.forEach(word => {
      builder.orWhere(function() {
        this.whereRaw(`LOWER(remove_accents(products.name)) LIKE ?`, [`%${word}%`])
          .orWhereRaw(`LOWER(remove_accents(categories.name)) LIKE ?`, [`%${word}%`])
          .orWhereRaw(`LOWER(remove_accents(parent_category.name)) LIKE ?`, [`%${word}%`]);
      });
    });
  }
}
