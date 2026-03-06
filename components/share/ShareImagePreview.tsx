import React from "react";
import { StyleSheet } from "react-native";
import { Image } from "expo-image";

import { Box } from "@/components/ui/box";

interface Props {
  imageUri: string;
}

export const ShareImagePreview: React.FC<Props> = ({ imageUri }) => {
  return (
    <Box className="items-center py-3 px-4">
      <Image
        source={{ uri: imageUri }}
        style={styles.image}
        contentFit="cover"
        transition={200}
      />
    </Box>
  );
};

const styles = StyleSheet.create({
  image: {
    width: 120,
    height: 120,
    borderRadius: 12,
  },
});
