/** Geometry of the Home lobby: where the arena picture and the character go on any screen size. */

/** The arena picture, and the middle of its glowing platform as a share of it. */
const PICTURE = { ratio: 1024 / 768, platformX: 0.676, platformY: 0.7 };
/** The picture is drawn a little wider than the screen, so the platform is closer to the middle. */
const ZOOM = 1.2;
/** Name plate and buttons at the top. */
const HEADER = 64;
const MIN_HEIGHT = 320;
const MAX_HEIGHT = 440;

export interface LobbyLayout {
  height: number;
  /** `end` is the distance from the side of the two buttons (negative: it runs past the screen there). */
  picture: { end: number; top: number; width: number; height: number };
  /** Where the feet stand; `start` is measured from the name plate's side. */
  feet: { start: number; top: number };
  /** Free height from the header down to the feet. */
  figure: number;
}

/** About 40% of the screen: the platform low in the scene, the character between it and the header. */
export function lobbyLayout(screenWidth: number, screenHeight: number, topInset: number): LobbyLayout {
  const height = Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, screenHeight * 0.41)) + topInset / 2);
  // A tablet's picture would be far taller than the stage; its platform then takes the whole floor.
  const width = Math.round(screenWidth * ZOOM);
  const pictureHeight = Math.round(width / PICTURE.ratio);
  const feetTop = Math.round(height * 0.83);
  return {
    height,
    picture: { end: screenWidth - width, top: Math.round(feetTop - pictureHeight * PICTURE.platformY), width, height: pictureHeight },
    feet: { start: Math.round(width * (1 - PICTURE.platformX)), top: feetTop },
    figure: feetTop - topInset - HEADER,
  };
}

/** How full a win-rate bar is. Win rates live between 45% and 60%, so a bar from zero would show no difference. */
export function winBar(rate: number): number {
  return Math.min(1, Math.max(0.05, (rate - 0.45) / 0.15));
}
