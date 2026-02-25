import { Image } from "@sendbird/uikit-react-native-foundation";
import { useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";

import { Box } from "@/components/ui/box";
import { getAuthorizedUrl } from "@/utils/sendbirdUrl";

const ImagePreview = () => {
  const { imageUri } = useLocalSearchParams();

  // Handle array case and decode URI
  const uri = Array.isArray(imageUri)
    ? decodeURI(imageUri[0])
    : decodeURI(imageUri || "");

  // Create authorized URL with ekey
  const authorizedUri = getAuthorizedUrl(uri);

  if (!uri) {
    return (
      <View className="flex-1 bg-white justify-center items-center">
        <Box>No image URI provided</Box>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-white justify-center items-center">
      <Box
        className="rounded-lg overflow-hidden"
        style={{ width: 250, height: 250 }}
      >
        <Image
          style={StyleSheet.absoluteFill}
          source={{ uri: authorizedUri }}
          resizeMode="cover"
          onError={(error) => {
            // Don't log URI as it may contain ekey
            console.error("Image load error");
          }}
          onLoad={() => {
            // Don't log URI as it may contain ekey
            console.log("Image loaded successfully");
          }}
        />
      </Box>
    </View>
  );
};

export default ImagePreview;
