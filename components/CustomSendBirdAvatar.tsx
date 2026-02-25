import { Avatar } from "@sendbird/uikit-react-native-foundation";
import React from "react";
import { Text, View } from "react-native";

import { getAvatarInitials, getColorFromName } from "./CustomAvatar";

type Props = React.ComponentProps<typeof Avatar> & {
  name: string;
};

const SmartAvatar: React.FC<Props> = ({
  uri,
  size,
  name,
  containerStyle,
  ...rest
}) => {
  const hasImage = Boolean(uri);
  const { bg, text } = getColorFromName(name || "U");

  return (
    <View
      style={[
        {
          width: size,
          height: size,
        },
        containerStyle,
      ]}
    >
      <Avatar
        uri={hasImage ? uri : undefined}
        size={size}
        containerStyle={[
          {
            backgroundColor: bg,
          },
          containerStyle,
        ]}
        {...rest}
      />

      {!hasImage && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: size,
            height: size,
            borderRadius: size ? size / 2 : 16,
            backgroundColor: bg,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Text
            style={{
              color: text,
              fontSize: size ? size * 0.42 : 16,
              fontFamily: "NunitoBold",
            }}
          >
            {getAvatarInitials(name || "U")}
          </Text>
        </View>
      )}
    </View>
  );
};

export default SmartAvatar;
