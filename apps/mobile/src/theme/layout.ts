/**
 * Layout helpers missing from React Native 0.88.
 * `StyleSheet.absoluteFillObject` was removed; spread `absoluteFillObject` instead:
 *   overlay: { ...absoluteFillObject, backgroundColor: ... }
 * For a plain style prop, `StyleSheet.absoluteFill` still works.
 */
export const absoluteFillObject = {
  position: 'absolute',
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
} as const;
