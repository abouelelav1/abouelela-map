/** Moving frames, by an item's `art`: the loop, and the still picture for lists and for less motion. */
export const animatedBorders: Readonly<Record<string, { animated: number; still: number }>> = {
  border_queen_of_ice: {
    animated: require('../../assets/cosmetics/animated/border_queen_of_ice_animated.webp') as number,
    still: require('../../assets/cosmetics/animated/border_queen_of_ice_static.png') as number,
  },
  border_haneen: {
    animated: require('../../assets/cosmetics/animated/border_haneen_animated.webp') as number,
    still: require('../../assets/cosmetics/animated/border_haneen_static.png') as number,
  },
  border_admin: {
    animated: require('../../assets/cosmetics/animated/border_admin_animated.webp') as number,
    still: require('../../assets/cosmetics/animated/border_admin_static.png') as number,
  },
};
