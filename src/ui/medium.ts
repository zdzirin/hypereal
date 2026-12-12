export const media = ['Paintings', 'Photography', 'Prints & drawings', 'Other media'] as const

export function matchesMedium(medium: string): (typeof media)[number] {
  if (
    /photo|gelatin silver|chromogenic|cyanotype|(?:dye|carbon) transfer|print on fibre|polaroid|daguerreotype|albumen|collodion|transparency/i.test(
      medium,
    )
  )
    return 'Photography'
  if (/paint|\boil\b|tempera|acrylic|gouache|watercol|fresco|encaustic|casein/i.test(medium))
    return 'Paintings'
  if (/weav|wool|tapestry|textile|embroider|woven|gilt thread/i.test(medium)) return 'Other media'
  if (
    /print|engraving|woodcut|etching|lithograph|\bink\b|graphite|paper|charcoal|pencil|pastel|drypoint|mezzotint/i.test(
      medium,
    )
  )
    return 'Prints & drawings'
  return 'Other media'
}

export function backing(medium: string) {
  const family = matchesMedium(medium)
  if (family === 'Photography') return 'photopaper'
  if (family === 'Prints & drawings') return 'matboard'
  if (family === 'Paintings') return 'verso'
  return /weav|wool|textile|thread|cotton|tapestry|embroid|silk|lace|woven|linen/i.test(medium)
    ? 'lacing'
    : 'matboard'
}
