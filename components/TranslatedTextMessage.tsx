import type { Pin } from "@/api/keyplans";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import useMessageTranslation from "@/hooks/useMessageTranslation";
import { ReactionAddons } from "@/local_packages/uikit-react-native/src";
import { jsonParseWithFallback } from "@/utils";
import { useSendbirdChat } from "@sendbird/uikit-react-native";
import type { RegexTextPattern } from "@sendbird/uikit-react-native-foundation";
import { RegexText } from "@sendbird/uikit-react-native-foundation";
import type { SendbirdUserMessage } from "@sendbird/uikit-utils";
import { isMyMessage, urlRegexStrict } from "@sendbird/uikit-utils";
import classNames from "classnames";
import { Image } from "expo-image";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  Image as RNImage,
  Text as RNText,
  TouchableOpacity,
  View,
} from "react-native";
import AudioPlayer from "./AudioPlayer";
import CustomImagePreviewModal from "./CustomImagePreviewModal";
import TranslateButtonAnimated from "./TranslateButtonAnimated";
interface TranslatedTextMessageProps {
  firstLanguage: string;
  secondLanguage: string;
  message: SendbirdUserMessage;
  messageWithTranslations: {
    translations?: Record<string, string>;
    message: string;
  };
  messageLanguage?: string | null;
  channel: any;
  triggerTranslateId?: string | null; // Message ID to trigger translation from bottom sheet
  onTranslateTriggered?: () => void; // Callback when translation is triggered
  onTranslationStateChange?: (messageId: string, isTranslated: boolean) => void; // Callback when translation state changes
}

const TranslatedTextMessage = ({
  firstLanguage,
  secondLanguage,
  message,
  channel,
  triggerTranslateId,
  onTranslateTriggered,
  onTranslationStateChange,
}: TranslatedTextMessageProps) => {
  const { t } = useTranslation("chat");
  const { currentUser } = useSendbirdChat();
  const currentUserId = currentUser?.userId;
  const isMyMsg = isMyMessage(message, currentUserId);

  // Check if message was edited by user (isEdited: true in data)
  const isEdited = (() => {
    try {
      const data = message?.data ? JSON.parse(message.data) : {};
      return data.isEdited === true;
    } catch {
      return false;
    }
  })();

  // Extract message data
  const messageData = (() => {
    try {
      return message?.data
        ? (jsonParseWithFallback(message.data, {}) as Record<string, unknown>)
        : ({} as Record<string, unknown>);
    } catch {
      return {} as Record<string, unknown>;
    }
  })();

  // Check if message has an image (from camera photo with caption)
  const imageUrl = ((messageData.thumbnail_url as string | undefined) ||
    (messageData.photo_url as string | undefined) ||
    ((messageData.originalMessageInfo as Record<string, unknown> | undefined)
      ?.thumbnail_url as string | undefined) ||
    ((messageData.originalMessageInfo as Record<string, unknown> | undefined)
      ?.photo_url as string | undefined)) as string | undefined;
  const hasImage = !!imageUrl;

  // Check if message has a pin (from camera photo with pin)
  const pinData = messageData.pin as Pin | undefined;
  const hasPin = !!pinData;

  // Check if message has a voice file (from dismissed task suggestion or text message with voice)
  const voiceFileData = (() => {
    // Check for voiceFile directly in data
    if (messageData.voiceFile) {
      const voiceFile = messageData.voiceFile as {
        url?: string;
        uri?: string;
        object_key?: string;
        durationMillis?: number;
      };
      return voiceFile.url || voiceFile.uri;
    }
    // Check originalMessageInfo for voiceFileUri
    const originalMessageInfo = messageData.originalMessageInfo as
      | Record<string, unknown>
      | undefined;
    if (originalMessageInfo?.voiceFileUri) {
      return originalMessageInfo.voiceFileUri as string;
    }
    return null;
  })();
  const hasVoiceFile = !!voiceFileData;

  // State for image preview modal
  const [isImagePreviewOpen, setIsImagePreviewOpen] = useState(false);

  const channelId = channel?.url || "";
  const messageId = message.messageId.toString();
  const editedPostfix = isEdited
    ? t("channelMessage.editedPostfix", " (edited)")
    : "";
  const messageText = `${message.message}${editedPostfix}`;

  // Use the shared translation hook
  const {
    shouldShowTranslateButton,
    isPending,
    handleTranslate,
    differentTranslation,
    shouldShowTranslationUI,
    showTranslation,
  } = useMessageTranslation({
    text: message.message,
    messageId,
    channelId,
    isMyMessage: isMyMsg,
    firstLanguage,
    secondLanguage,
    triggerTranslateId,
    onTranslateTriggered,
    onTranslationStateChange,
  });

  const handlePressURL = (url: string) => {
    const targetUrl = (() => {
      if (/^https?:\/\//i.test(url)) {
        return url;
      }
      if (/^https?:/i.test(url)) {
        return url.replace(/^https?:/i, (match) => `${match.toLowerCase()}//`);
      }
      return `https://${url}`;
    })();
    Linking.openURL(targetUrl);
  };

  const urlRegexLenient = new RegExp(
    urlRegexStrict.source.replace(
      "(https?:\\\\/\\\\/|www\\\\.)",
      "(https?:\\\\/\\\\/|https?:|www\\\\.)",
    ),
    "gi",
  );

  const urlPatterns: RegexTextPattern[] = [
    {
      regex: urlRegexLenient,
      replacer({ match, index, keyPrefix }) {
        return (
          <RNText
            key={`${keyPrefix}-${index}`}
            onPress={() => handlePressURL(match)}
            style={{ textDecorationLine: "underline" }}
          >
            {match}
          </RNText>
        );
      },
    },
  ];

  // Don't render image if customType is "image_uploaded" - image is already rendered above
  const shouldRenderImage = hasImage && message.customType !== "image_uploaded";

  return (
    <Box className="relative">
      {/* Display image if present (for standalone messages, not image_uploaded captions) */}
      {shouldRenderImage && (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => setIsImagePreviewOpen(true)}
        >
          <View className="w-full max-w-[300px] rounded-t-[19px] overflow-hidden bg-[#f0f0f0] relative">
            <Image
              source={{ uri: imageUrl }}
              className="w-full aspect-square"
              contentFit="cover"
            />
            {/* Pin overlay for images with location pins */}
            {hasPin && (
              <View
                className="absolute right-2 bottom-2 w-[60px] h-[60px]"
                pointerEvents="none"
              >
                <RNImage
                  source={require("@/assets/images/pin.png")}
                  className="w-full h-full"
                />
              </View>
            )}
          </View>
        </TouchableOpacity>
      )}
      {/* Image Preview Modal */}
      {isImagePreviewOpen && imageUrl && (
        <CustomImagePreviewModal
          imageUri={imageUrl}
          onClose={() => setIsImagePreviewOpen(false)}
          pin={pinData}
          channel={channel}
          showPinButton={!!channel}
          senderName={message?.sender?.nickname}
          timestamp={message?.createdAt}
        />
      )}
      <Box
        className={classNames(`rounded-[19px] p-3 gap-y-2 pb-2 relative`, {
          "rounded-[0px]": hasImage,
          "rounded-b-[19px]": hasImage && hasVoiceFile,
          "bg-[#C7EBFC]": isMyMsg,
          "bg-[#EEEEEE]": !isMyMsg,
        })}
      >
        <Text
          className={classNames("font-[400]", {
            "text-[#000000E0] text-[16px]": !showTranslation,
            "text-[#00000080] text-[12px]": showTranslation,
          })}
        >
          <RegexText patterns={urlPatterns}>{messageText}</RegexText>
        </Text>
        {shouldShowTranslationUI && differentTranslation && (
          <Box className="flex-col">
            <Box className="h-[1px] bg-[#00000020] my-1 w-full" />
            <Text className="text-[#000000E0] text-[16px] font-[400]">
              <RegexText patterns={urlPatterns}>
                {differentTranslation}
              </RegexText>
            </Text>
          </Box>
        )}
        {shouldShowTranslateButton && (
          <TranslateButtonAnimated
            onPress={handleTranslate}
            translateText={t("channelMessage.translate")}
          />
        )}
        {isPending && (
          <Box className="flex-col">
            <Box className="h-[1px] bg-[#00000020] my-1 w-full" />
            <Box className="flex-row items-center justify-center gap-2">
              <ActivityIndicator size="small" color="#000000E0" />
            </Box>
          </Box>
        )}

        {/* Voice playback if voice file exists */}
        {hasVoiceFile && (
          <Box className="mt-2">
            <Box className="h-[1px] bg-[#00000020] my-1" />
            <AudioPlayer audioUrl={voiceFileData} />
          </Box>
        )}
      </Box>
      {/* OG Preview */}
      {message.ogMetaData && (
        <Pressable
          onPress={() =>
            message.ogMetaData?.url && handlePressURL(message.ogMetaData.url)
          }
          className="mt-1 rounded-[12px] overflow-hidden bg-[#F5F5F5]"
          style={{ maxWidth: 240 }}
        >
          {message.ogMetaData.defaultImage?.url && (
            <Image
              source={{ uri: message.ogMetaData.defaultImage.url }}
              style={{ width: 240, height: 126 }}
              resizeMode="cover"
            />
          )}
          <Box className="p-3">
            {message.ogMetaData.title && (
              <Text
                className="text-[14px] font-[600] text-[#000000E0] mb-1"
                numberOfLines={2}
              >
                {message.ogMetaData.title}
              </Text>
            )}
            {message.ogMetaData.description && (
              <Text
                className="text-[12px] text-[#00000080] mb-1"
                numberOfLines={2}
              >
                {message.ogMetaData.description}
              </Text>
            )}
            {message.ogMetaData.url && (
              <Text className="text-[11px] text-[#00000060]" numberOfLines={1}>
                {message.ogMetaData.url}
              </Text>
            )}
          </Box>
        </Pressable>
      )}
      {/* Reactions */}
      {channel && message && (
        <ReactionAddons.Message channel={channel} message={message} />
      )}
    </Box>
  );
};

export default TranslatedTextMessage;
