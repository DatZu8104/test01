import {
  INVITE_QR_A4_THEME,
  INVITE_QR_CARD_THEME,
} from "@/constants/inviteQrCard";
import {
  ClipOp,
  FontStyle,
  ImageFormat,
  PaintStyle,
  Skia,
  type SkCanvas,
  type SkFont,
  type SkImage,
  type SkPaint,
  type SkRect,
} from "@shopify/react-native-skia";
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system";

const A4_WIDTH = INVITE_QR_A4_THEME.width;
const A4_HEIGHT = INVITE_QR_A4_THEME.height;

const CARD_WIDTH = INVITE_QR_A4_THEME.card.width;
const CARD_HEIGHT = INVITE_QR_A4_THEME.card.height;
const CARD_X = Math.round((A4_WIDTH - CARD_WIDTH) / 2);
const CARD_Y = INVITE_QR_A4_THEME.card.y;

const THUMB_SIZE = INVITE_QR_A4_THEME.thumbnail.size;
const THUMB_CX = CARD_X + CARD_WIDTH / 2;
const THUMB_CY = CARD_Y + INVITE_QR_A4_THEME.thumbnail.yCenterOffset;
const THUMB_CORNER_RADIUS = INVITE_QR_A4_THEME.thumbnail.cornerRadius;

const QR_SIZE = INVITE_QR_A4_THEME.qr.size;
const QR_X = CARD_X + Math.round((CARD_WIDTH - QR_SIZE) / 2);
const QR_Y = CARD_Y + INVITE_QR_A4_THEME.spacing.qrTopOffset;
const BRAND_LOGO_MODULE = require("@/assets/images/logo_new_white.png");
const HELPER_EMOJI = INVITE_QR_A4_THEME.text.helperEmoji;
const HELPER_EMOJI_GAP = INVITE_QR_A4_THEME.text.helperEmojiGap;
const EMOJI_FONT_FAMILIES = [
  "Apple Color Emoji",
  "Noto Color Emoji",
  "NotoColorEmoji",
  "Segoe UI Emoji",
  "EmojiOne Color",
] as const;

export interface GenerateInviteQrA4ImageParams {
  inviteLink: string;
  projectName: string;
  projectInitials: string;
  projectThumbnailDataUri?: string | null;
  qrCodeDataUri: string;
  cardHelperText: string;
  a4HelperText: string;
  brandText: string;
}

const getMimeTypeFromUri = (uri: string): string => {
  const cleanUri = uri.split("?")[0]?.toLowerCase() ?? "";
  if (cleanUri.endsWith(".jpg") || cleanUri.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  if (cleanUri.endsWith(".webp")) {
    return "image/webp";
  }
  if (cleanUri.endsWith(".gif")) {
    return "image/gif";
  }
  return "image/png";
};

const makePaint = (
  color: string,
  style: PaintStyle = PaintStyle.Fill,
  strokeWidth?: number,
): SkPaint => {
  const paint = Skia.Paint();
  paint.setColor(Skia.Color(color));
  paint.setStyle(style);
  if (style === PaintStyle.Stroke && strokeWidth) {
    paint.setStrokeWidth(strokeWidth);
  }
  return paint;
};

const fontMgr = Skia.FontMgr.System();

const dedupeFamilies = (families: readonly string[]): string[] => {
  const seen = new Set<string>();
  return families.filter((family) => {
    if (seen.has(family)) return false;
    seen.add(family);
    return true;
  });
};

const getFirstAvailableTypeface = (
  families: readonly string[],
  style: FontStyle,
) => {
  for (const family of dedupeFamilies(families)) {
    const typeface = fontMgr.matchFamilyStyle(family, style);
    if (typeface) {
      return typeface;
    }
  }
  return null;
};

const makeFont = (
  size: number,
  weight: "regular" | "bold",
  familyCandidates?: readonly string[],
): SkFont => {
  const preferredFamily =
    weight === "bold"
      ? INVITE_QR_CARD_THEME.fontFamilyBold
      : INVITE_QR_CARD_THEME.fontFamilyRegular;

  const fallbackStyle = weight === "bold" ? FontStyle.Bold : FontStyle.Normal;
  const families = familyCandidates ?? [
    preferredFamily,
    INVITE_QR_CARD_THEME.fontFamilyRegular,
    "sans-serif",
  ];

  const typeface = getFirstAvailableTypeface(families, fallbackStyle);

  const font = Skia.Font(typeface ?? undefined, size);
  return font;
};

const extractBase64 = (dataUri: string): string => {
  const commaIndex = dataUri.indexOf(",");
  if (commaIndex === -1) return dataUri;
  return dataUri.slice(commaIndex + 1);
};

const imageFromDataUri = (dataUri?: string | null): SkImage | null => {
  if (!dataUri) return null;
  try {
    const base64 = extractBase64(dataUri);
    const data = Skia.Data.fromBase64(base64);
    return Skia.Image.MakeImageFromEncoded(data);
  } catch {
    return null;
  }
};

const getDataUriFromLocalAsset = async (
  moduleId: number,
): Promise<string | null> => {
  try {
    const asset = Asset.fromModule(moduleId);
    if (!asset.localUri) {
      await asset.downloadAsync();
    }

    const localUri = asset.localUri ?? asset.uri;
    if (!localUri) return null;

    const base64 = await FileSystem.readAsStringAsync(localUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const mimeType = getMimeTypeFromUri(localUri);
    return `data:${mimeType};base64,${base64}`;
  } catch {
    return null;
  }
};

const measureTextWidth = (
  font: SkFont,
  text: string,
  paint: SkPaint,
): number => {
  return font.measureText(text, paint).width;
};

const fitTextToWidth = (
  text: string,
  font: SkFont,
  paint: SkPaint,
  maxWidth: number,
): string => {
  if (!text) return text;
  if (measureTextWidth(font, text, paint) <= maxWidth) return text;

  let output = text.trim();
  while (output.length > 1) {
    output = output.slice(0, -1);
    const candidate = `${output}…`;
    if (measureTextWidth(font, candidate, paint) <= maxWidth) {
      return candidate;
    }
  }

  return "…";
};

const drawCenteredText = (
  canvas: SkCanvas,
  text: string,
  centerX: number,
  baselineY: number,
  font: SkFont | SkFont[],
  paint: SkPaint,
  maxWidth: number,
): void => {
  const fontCandidates = Array.isArray(font) ? font : [font];

  let resolvedFont = fontCandidates[0];
  let safeText = fitTextToWidth(text, resolvedFont, paint, maxWidth);
  let width = measureTextWidth(resolvedFont, safeText, paint);

  if ((!width || Number.isNaN(width)) && safeText.trim()) {
    for (const candidateFont of fontCandidates.slice(1)) {
      const candidateText = fitTextToWidth(
        text,
        candidateFont,
        paint,
        maxWidth,
      );
      const candidateWidth = measureTextWidth(
        candidateFont,
        candidateText,
        paint,
      );
      if (candidateWidth > 0 && !Number.isNaN(candidateWidth)) {
        resolvedFont = candidateFont;
        safeText = candidateText;
        width = candidateWidth;
        break;
      }
    }
  }

  if (!safeText) {
    return;
  }

  const x = centerX - width / 2;
  canvas.drawText(safeText, x, baselineY, paint, resolvedFont);
};

const wrapTextByWidth = (
  text: string,
  font: SkFont,
  paint: SkPaint,
  maxWidth: number,
  maxLines: number,
): string[] => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [""];

  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (measureTextWidth(font, candidate, paint) <= maxWidth) {
      currentLine = candidate;
      continue;
    }

    if (currentLine) {
      lines.push(currentLine);
    }
    currentLine = word;
    if (lines.length === maxLines - 1) {
      break;
    }
  }

  if (currentLine && lines.length < maxLines) {
    lines.push(currentLine);
  }

  if (lines.length > maxLines) {
    lines.length = maxLines;
  }

  if (lines.length === maxLines) {
    const lastLineIndex = lines.length - 1;
    lines[lastLineIndex] = fitTextToWidth(
      lines[lastLineIndex] ?? "",
      font,
      paint,
      maxWidth,
    );
  }

  return lines;
};

const drawImageCover = (
  canvas: SkCanvas,
  image: SkImage,
  destination: SkRect,
  cornerRadius: number,
  paint: SkPaint,
): void => {
  const sourceWidth = image.width();
  const sourceHeight = image.height();
  if (sourceWidth <= 0 || sourceHeight <= 0) return;

  const scale = Math.max(
    destination.width / sourceWidth,
    destination.height / sourceHeight,
  );
  const cropWidth = destination.width / scale;
  const cropHeight = destination.height / scale;
  const cropX = (sourceWidth - cropWidth) / 2;
  const cropY = (sourceHeight - cropHeight) / 2;

  const source = Skia.XYWHRect(cropX, cropY, cropWidth, cropHeight);
  const destinationRect = Skia.XYWHRect(
    destination.x,
    destination.y,
    destination.width,
    destination.height,
  );
  const clipRRect = Skia.RRectXY(destinationRect, cornerRadius, cornerRadius);

  canvas.save();
  canvas.clipRRect(clipRRect, ClipOp.Intersect, false);
  canvas.drawImageRect(image, source, destinationRect, paint);
  canvas.restore();
};

export const getDataUriFromImageUri = async (
  uri: string,
): Promise<string | null> => {
  if (!uri) return null;

  const destination =
    FileSystem.cacheDirectory +
    `invite-thumb-${Date.now()}-${Math.random().toString(36).slice(2)}.img`;

  try {
    const localUri = uri.startsWith("file://")
      ? uri
      : (await FileSystem.downloadAsync(uri, destination)).uri;

    const base64 = await FileSystem.readAsStringAsync(localUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const mimeType = getMimeTypeFromUri(uri);
    return `data:${mimeType};base64,${base64}`;
  } catch {
    return null;
  }
};

export const generateInviteQrA4Image = async (
  params: GenerateInviteQrA4ImageParams,
): Promise<string> => {
  const brandLogoDataUri = await getDataUriFromLocalAsset(BRAND_LOGO_MODULE);
  const brandLogoImage = imageFromDataUri(brandLogoDataUri);

  const surface = Skia.Surface.MakeOffscreen(A4_WIDTH, A4_HEIGHT);
  if (!surface) {
    throw new Error("Failed to create offscreen surface for invite QR");
  }

  const canvas = surface.getCanvas();
  const backgroundPaint = makePaint(INVITE_QR_A4_THEME.backgroundColor);
  const cardFillPaint = makePaint(INVITE_QR_CARD_THEME.backgroundColor);
  const cardBorderPaint = makePaint(
    INVITE_QR_A4_THEME.card.borderColor,
    PaintStyle.Stroke,
    INVITE_QR_A4_THEME.card.borderWidth,
  );
  const cardShadowPaint = makePaint(INVITE_QR_A4_THEME.card.shadow.color);
  cardShadowPaint.setAlphaf(INVITE_QR_A4_THEME.card.shadow.opacity);
  const fallbackThumbPaint = makePaint(
    INVITE_QR_CARD_THEME.thumbnailFallbackColor,
  );
  const thumbnailBorderPaint = makePaint(
    INVITE_QR_A4_THEME.thumbnail.borderColor,
    PaintStyle.Stroke,
    INVITE_QR_A4_THEME.thumbnail.borderWidth,
  );
  const qrContainerPaint = makePaint(INVITE_QR_CARD_THEME.qrContainerColor);
  const titleTextPaint = makePaint(INVITE_QR_A4_THEME.text.titleColor);
  const mutedTextPaint = makePaint(INVITE_QR_CARD_THEME.mutedColor);
  const onDarkTextPaint = makePaint(INVITE_QR_CARD_THEME.textOnDarkColor);
  const imagePaint = makePaint(INVITE_QR_CARD_THEME.backgroundColor);

  const helperFont = makeFont(
    INVITE_QR_A4_THEME.text.helperFontSize,
    "regular",
  );
  const titleFont = makeFont(INVITE_QR_A4_THEME.text.titleFontSize, "bold");
  const titleFallbackFont = makeFont(
    INVITE_QR_A4_THEME.text.titleFontSize,
    "regular",
  );
  const linkFont = makeFont(INVITE_QR_A4_THEME.text.linkFontSize, "regular");
  const helperBelowCardFont = makeFont(
    INVITE_QR_A4_THEME.text.belowCardHelperFontSize,
    "regular",
  );
  const initialsFont = makeFont(
    INVITE_QR_A4_THEME.text.fallbackInitialsFontSize,
    "bold",
  );
  const brandFont = makeFont(INVITE_QR_A4_THEME.text.brandFontSize, "bold");
  const helperEmojiFont = makeFont(
    INVITE_QR_A4_THEME.text.helperEmojiFontSize,
    "regular",
    EMOJI_FONT_FAMILIES,
  );

  canvas.drawRect(Skia.XYWHRect(0, 0, A4_WIDTH, A4_HEIGHT), backgroundPaint);

  const cardRect = Skia.XYWHRect(CARD_X, CARD_Y, CARD_WIDTH, CARD_HEIGHT);
  const cardShadowRect = Skia.XYWHRect(
    CARD_X,
    CARD_Y + INVITE_QR_A4_THEME.card.shadow.offsetY,
    CARD_WIDTH,
    CARD_HEIGHT,
  );
  const cardShadowRRect = Skia.RRectXY(
    cardShadowRect,
    INVITE_QR_A4_THEME.card.cornerRadius,
    INVITE_QR_A4_THEME.card.cornerRadius,
  );
  canvas.drawRRect(cardShadowRRect, cardShadowPaint);

  const cardRRect = Skia.RRectXY(
    cardRect,
    INVITE_QR_A4_THEME.card.cornerRadius,
    INVITE_QR_A4_THEME.card.cornerRadius,
  );
  canvas.drawRRect(cardRRect, cardFillPaint);
  if (INVITE_QR_A4_THEME.card.borderWidth > 0) {
    canvas.drawRRect(cardRRect, cardBorderPaint);
  }

  const thumbnailRect = Skia.XYWHRect(
    THUMB_CX - THUMB_SIZE / 2,
    THUMB_CY - THUMB_SIZE / 2,
    THUMB_SIZE,
    THUMB_SIZE,
  );

  const thumbnailFramePadding =
    INVITE_QR_A4_THEME.thumbnail.overlapFramePadding;
  const thumbnailFrameRect = Skia.XYWHRect(
    thumbnailRect.x - thumbnailFramePadding,
    thumbnailRect.y - thumbnailFramePadding,
    thumbnailRect.width + thumbnailFramePadding * 2,
    thumbnailRect.height + thumbnailFramePadding * 2,
  );
  const thumbnailFrameRRect = Skia.RRectXY(
    thumbnailFrameRect,
    THUMB_CORNER_RADIUS + thumbnailFramePadding,
    THUMB_CORNER_RADIUS + thumbnailFramePadding,
  );
  canvas.drawRRect(thumbnailFrameRRect, cardFillPaint);
  if (INVITE_QR_A4_THEME.thumbnail.borderWidth > 0) {
    canvas.drawRRect(thumbnailFrameRRect, thumbnailBorderPaint);
  }

  const thumbnailImage = imageFromDataUri(params.projectThumbnailDataUri);
  if (thumbnailImage) {
    drawImageCover(
      canvas,
      thumbnailImage,
      thumbnailRect,
      THUMB_CORNER_RADIUS,
      imagePaint,
    );
  } else {
    const thumbnailRRect = Skia.RRectXY(
      thumbnailRect,
      THUMB_CORNER_RADIUS,
      THUMB_CORNER_RADIUS,
    );
    canvas.drawRRect(thumbnailRRect, fallbackThumbPaint);
    drawCenteredText(
      canvas,
      params.projectInitials,
      THUMB_CX,
      THUMB_CY + 26,
      initialsFont,
      titleTextPaint,
      THUMB_SIZE - 24,
    );
  }
  const thumbnailBorderRRect = Skia.RRectXY(
    thumbnailRect,
    THUMB_CORNER_RADIUS,
    THUMB_CORNER_RADIUS,
  );
  if (INVITE_QR_A4_THEME.thumbnail.borderWidth > 0) {
    canvas.drawRRect(thumbnailBorderRRect, thumbnailBorderPaint);
  }

  const cardCenterX = CARD_X + CARD_WIDTH / 2;
  const helperBaselineY = CARD_Y + INVITE_QR_A4_THEME.spacing.helperTopOffset;
  const helperLabel = params.cardHelperText;
  const helperEmojiWidth = measureTextWidth(
    helperEmojiFont,
    HELPER_EMOJI,
    mutedTextPaint,
  );
  const helperHasEmoji =
    helperEmojiWidth > 0 && !Number.isNaN(helperEmojiWidth);
  const cardHelperMaxWidth = CARD_WIDTH - 220;
  const helperLabelSafe = fitTextToWidth(
    helperLabel,
    helperFont,
    mutedTextPaint,
    helperHasEmoji
      ? Math.max(cardHelperMaxWidth - helperEmojiWidth - HELPER_EMOJI_GAP, 0)
      : cardHelperMaxWidth,
  );
  const helperLabelWidth = measureTextWidth(
    helperFont,
    helperLabelSafe,
    mutedTextPaint,
  );
  const helperTotalWidth = helperHasEmoji
    ? helperEmojiWidth + HELPER_EMOJI_GAP + helperLabelWidth
    : helperLabelWidth;
  let helperStartX = cardCenterX - helperTotalWidth / 2;

  if (helperHasEmoji) {
    canvas.drawText(
      HELPER_EMOJI,
      helperStartX,
      helperBaselineY,
      mutedTextPaint,
      helperEmojiFont,
    );
    helperStartX += helperEmojiWidth + HELPER_EMOJI_GAP;
  }

  canvas.drawText(
    helperLabelSafe,
    helperStartX,
    helperBaselineY,
    mutedTextPaint,
    helperFont,
  );

  drawCenteredText(
    canvas,
    params.projectName,
    cardCenterX,
    CARD_Y + INVITE_QR_A4_THEME.spacing.titleTopOffset,
    [titleFont, titleFallbackFont, helperFont],
    titleTextPaint,
    CARD_WIDTH - 180,
  );

  const qrContainerPadding = INVITE_QR_A4_THEME.qr.containerPadding;
  const qrContainerRect = Skia.XYWHRect(
    QR_X - qrContainerPadding,
    QR_Y - qrContainerPadding,
    QR_SIZE + qrContainerPadding * 2,
    QR_SIZE + qrContainerPadding * 2,
  );
  const qrContainerRRect = Skia.RRectXY(
    qrContainerRect,
    INVITE_QR_A4_THEME.qr.containerRadius,
    INVITE_QR_A4_THEME.qr.containerRadius,
  );
  canvas.drawRRect(qrContainerRRect, qrContainerPaint);

  const qrImage = imageFromDataUri(params.qrCodeDataUri);
  if (!qrImage) {
    throw new Error("Failed to decode QR image data");
  }
  const qrDestination = Skia.XYWHRect(QR_X, QR_Y, QR_SIZE, QR_SIZE);
  const qrSource = Skia.XYWHRect(0, 0, qrImage.width(), qrImage.height());
  canvas.drawImageRect(qrImage, qrSource, qrDestination, imagePaint);

  drawCenteredText(
    canvas,
    params.inviteLink,
    cardCenterX,
    CARD_Y + CARD_HEIGHT - INVITE_QR_A4_THEME.spacing.linkBottomOffset,
    linkFont,
    mutedTextPaint,
    CARD_WIDTH - 180,
  );

  const helperTextTrimmed = params.a4HelperText.trim();
  const commaIndex = helperTextTrimmed.indexOf(",");
  const helperMaxWidth = CARD_WIDTH + 200;
  const helperLines: string[] =
    commaIndex > -1 && commaIndex < helperTextTrimmed.length - 1
      ? [
          fitTextToWidth(
            helperTextTrimmed.slice(0, commaIndex + 1).trim(),
            helperBelowCardFont,
            onDarkTextPaint,
            helperMaxWidth,
          ),
          fitTextToWidth(
            helperTextTrimmed.slice(commaIndex + 1).trim(),
            helperBelowCardFont,
            onDarkTextPaint,
            helperMaxWidth,
          ),
        ]
      : wrapTextByWidth(
          helperTextTrimmed,
          helperBelowCardFont,
          onDarkTextPaint,
          helperMaxWidth,
          2,
        );

  helperLines.slice(0, 2).forEach((line, index) => {
    if (!line) {
      return;
    }
    drawCenteredText(
      canvas,
      line,
      A4_WIDTH / 2,
      CARD_Y +
        CARD_HEIGHT +
        INVITE_QR_A4_THEME.spacing.helperBelowCardTopOffset +
        index * INVITE_QR_A4_THEME.text.belowCardHelperLineHeight,
      helperBelowCardFont,
      onDarkTextPaint,
      helperMaxWidth,
    );
  });

  const brandY = A4_HEIGHT - INVITE_QR_A4_THEME.spacing.brandBottomOffset;
  if (brandLogoImage) {
    const logoTargetWidth = INVITE_QR_A4_THEME.brand.logoWidth;
    const logoScale = logoTargetWidth / brandLogoImage.width();
    const logoTargetHeight = Math.round(brandLogoImage.height() * logoScale);
    const logoRect = Skia.XYWHRect(
      (A4_WIDTH - logoTargetWidth) / 2,
      brandY - logoTargetHeight / 2,
      logoTargetWidth,
      logoTargetHeight,
    );
    const logoSource = Skia.XYWHRect(
      0,
      0,
      brandLogoImage.width(),
      brandLogoImage.height(),
    );
    canvas.drawImageRect(brandLogoImage, logoSource, logoRect, imagePaint);
  } else {
    drawCenteredText(
      canvas,
      params.brandText,
      A4_WIDTH / 2,
      brandY + 18,
      brandFont,
      onDarkTextPaint,
      420,
    );
  }

  surface.flush();
  const snapshot = surface.makeImageSnapshot();
  const base64Png = snapshot.encodeToBase64(ImageFormat.PNG, 100);
  const outputUri = `${FileSystem.cacheDirectory}invite-qr-a4-${Date.now()}.png`;

  await FileSystem.writeAsStringAsync(outputUri, base64Png, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return outputUri;
};
