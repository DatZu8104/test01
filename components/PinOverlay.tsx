import { SendbirdFileMessage } from "@sendbird/uikit-utils";
import { useEffect, useState } from "react";
import { Image, TouchableOpacity, View } from "react-native";

interface PinOverlayProps {
  message: SendbirdFileMessage;
  onPress: () => void;
}

const PinOverlay = ({ message, onPress }: PinOverlayProps) => {
  const [imageHeight, setImageHeight] = useState(160);
  const IMAGE_WIDTH = 240;
  useEffect(() => {
    // Get actual image dimensions to calculate proper height
    // UIKit uses: height = 240 * (imageHeight / imageWidth) for portrait images
    const imageUri = message.url || message.plainUrl || "";
    if (imageUri) {
      Image.getSize(
        imageUri,
        (width, height) => {
          if (height > width) {
            const ratio = height / width;
            setImageHeight(IMAGE_WIDTH * ratio);
          }
        },
        () => {
          // On error, keep default height
        },
      );
    }
  }, [message.url, message.plainUrl]);

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: imageHeight,
        pointerEvents: "box-none", // Allow touches to pass through except on pin
      }}
    >
      <TouchableOpacity
        onPress={onPress}
        className="absolute w-[60] h-[60] right-2 bottom-2"
      >
        <Image
          source={require("@/assets/images/pin.png")}
          style={{ width: "100%", height: "100%" }}
        />
      </TouchableOpacity>
    </View>
  );
};

export default PinOverlay;
