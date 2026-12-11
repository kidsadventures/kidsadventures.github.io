// Who is where, shared between the dog yard and the other pets' homes so they can notice each other.
export const world = {
  /** Dogs out in the yard, and dogs visiting the living room. */
  dogsInYard: [] as string[],
  dogsInside: [] as string[],
  /** Cats, parrots and gerbils visiting the yard. */
  yardCritters: [] as { name: string; species: string }[],
  /** Cats at home in the living room (what indoor dogs meet). */
  catsHome: [] as string[],
  /** True while the yard is swapped for the dog park. */
  yardHidden: false,
};
