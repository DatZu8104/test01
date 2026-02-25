import React, { useMemo } from "react";
import { StyleSheet } from "react-native";

import SquareAvatar from "@/components/SquareAvatar";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { INVITE_QR_CARD_THEME } from "@/constants/inviteQrCard";

const BOTTOM_SHEET_THUMBNAIL_SIZE = 64;

const styles = StyleSheet.create({
  cardWrapper: {
    paddingTop: BOTTOM_SHEET_THUMBNAIL_SIZE / 2,
  },
  card: {
    borderWidth: 1,
    borderColor: INVITE_QR_CARD_THEME.borderColor,
    borderRadius: INVITE_QR_CARD_THEME.cardBorderRadius,
    overflow: "visible",
  },
  thumbnailContainer: {
    position: "absolute",
    top: -(BOTTOM_SHEET_THUMBNAIL_SIZE / 2),
    zIndex: 2,
  },
});

interface InviteQrCardProps {
  inviteLink: string;
  projectName: string;
  projectThumbnailUrl?: string | null;
  helperText: string;
  renderQrCode: () => React.ReactNode;
}

export const getProjectInitials = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return "P";
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0]?.slice(0, 2).toUpperCase() ?? "P";
  }
  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
};

const InviteQrCard = ({
  inviteLink,
  projectName,
  projectThumbnailUrl,
  helperText,
  renderQrCode,
}: InviteQrCardProps) => {
  const initials = useMemo(
    () => getProjectInitials(projectName),
    [projectName],
  );

  return (
    <Box style={styles.cardWrapper}>
      <Box
        className="bg-white px-4 pb-3 pt-8 items-center relative"
        style={styles.card}
      >
        <Box style={styles.thumbnailContainer}>
          <SquareAvatar
            uri={projectThumbnailUrl || ""}
            name={initials}
            size="md"
            className="pt-0 pb-0"
            imageClassName="w-[64] h-[64] border-info-500 border-2"
            nameClassName="hidden"
          />
        </Box>

        <Text className="text-typography-500 text-xs mt-2">{`👋 ${helperText}`}</Text>
        <Text
          className="text-info-700 text-lg font-bold mt-1 text-center"
          numberOfLines={1}
        >
          {projectName}
        </Text>

        <Box className="bg-white rounded-2xl p-2 mt-3">{renderQrCode()}</Box>

        <Text
          className="text-typography-500 mt-2 text-center"
          size="sm"
          numberOfLines={1}
        >
          {inviteLink}
        </Text>
      </Box>
    </Box>
  );
};

export default InviteQrCard;
