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
  const { bg, text, border } = getColorFromName(name || "U");

  if (hasImage) {
    // Border goes on Avatar's containerStyle. Its image uses absoluteFill relative to
    // the content box (inside the border), so it's naturally inset 1px on all sides —
    // a properly centred gray ring with no overflow tricks needed.
    return (
      <Avatar
        uri={uri}
        size={size}
        containerStyle={[
          {
            backgroundColor: bg,
            borderWidth: 1,
            borderColor: "#E0E0E0",
          },
          containerStyle,
        ]}
        {...rest}
      />
    );
  }

  // No image: render the initials circle directly. A simple View with a border and
  // centred text — no absolute overlay, so the border is always symmetric.
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size ? size / 2 : 16,
          backgroundColor: bg,
          borderWidth: 1,
          borderColor: border,
          justifyContent: "center",
          alignItems: "center",
        },
        containerStyle,
      ]}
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
  );
};

export default SmartAvatar;
