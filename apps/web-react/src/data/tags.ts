/** Tags typed as one line: split on the Latin, Persian/Arabic and Chinese commas. */
export const parseTags = (value: string): string[] =>
  value.split(/[,،，、]/).map(tag => tag.trim()).filter(Boolean)
