import { useRef, useState } from "react";
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from "react-native";
import {
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

import { AntDesign, EvilIcons, Ionicons } from "@expo/vector-icons";
import classNames from "classnames";
import { Paperclip } from "lucide-react-native";
import Pdf from "react-native-pdf";

import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { isPdfMimeType, isVideoMimeType } from "@/hooks/useTaskAttachments";
import type { TaskAttachmentListItem } from "@/hooks/useTaskAttachments";

type TranslateFunction = (
  key: string,
  options?: Record<string, unknown>,
) => string;

type AttachmentIconName =
  | "image-outline"
  | "videocam-outline"
  | "document-text-outline"
  | "document-outline";

const getAttachmentIconName = (mimeType: string): AttachmentIconName => {
  if (mimeType.startsWith("image/")) {
    return "image-outline";
  }
  if (isVideoMimeType(mimeType)) {
    return "videocam-outline";
  }
  if (isPdfMimeType(mimeType)) {
    return "document-text-outline";
  }
  return "document-outline";
};

interface TaskAttachmentsSectionProps {
  canEditTask: boolean;
  t: TranslateFunction;
  taskAttachments: TaskAttachmentListItem[];
  attachmentThumbnailMap: Record<string, string>;
  onPickPhotoAttachments: () => void;
  onPickFileAttachments: () => void;
  onRemoveAttachment: (attachment: TaskAttachmentListItem) => void;
  onOpenAttachmentPreview: (attachment: TaskAttachmentListItem) => void;
  onAttachmentStripDraggingChange: (isDragging: boolean) => void;
}

const TaskAttachmentsSection = ({
  canEditTask,
  t,
  taskAttachments,
  attachmentThumbnailMap,
  onPickPhotoAttachments,
  onPickFileAttachments,
  onRemoveAttachment,
  onOpenAttachmentPreview,
  onAttachmentStripDraggingChange,
}: TaskAttachmentsSectionProps) => {
  const attachmentListRef = useRef<FlatList<TaskAttachmentListItem> | null>(
    null,
  );
  const [stripViewportWidth, setStripViewportWidth] = useState(0);
  const [stripContentWidth, setStripContentWidth] = useState(0);
  const [stripOffsetX, setStripOffsetX] = useState(0);

  const canScrollAttachments =
    stripContentWidth > 0 && stripContentWidth - stripViewportWidth > 8;
  const showLeftIndicator = canScrollAttachments && stripOffsetX > 8;
  const showRightIndicator =
    canScrollAttachments &&
    stripOffsetX + stripViewportWidth < stripContentWidth - 8;

  const handleAttachmentStripLayout = (event: LayoutChangeEvent) => {
    setStripViewportWidth(event.nativeEvent.layout.width);
  };

  const handleAttachmentStripScroll = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    setStripOffsetX(event.nativeEvent.contentOffset.x);
  };

  const scrollAttachmentsByStep = (direction: -1 | 1) => {
    if (!attachmentListRef.current) {
      return;
    }

    const maxOffset = Math.max(stripContentWidth - stripViewportWidth, 0);
    const step = stripViewportWidth > 0 ? stripViewportWidth * 0.75 : 220;
    const nextOffset = Math.max(
      0,
      Math.min(maxOffset, stripOffsetX + direction * step),
    );

    attachmentListRef.current.scrollToOffset({
      offset: nextOffset,
      animated: true,
    });
    setStripOffsetX(nextOffset);
  };

  return (
    <Box className="py-1">
      <HStack className="gap-1 items-center">
        <Icon as={Paperclip} />
        <Text className="text-typography-900">{t("task.attachments")}</Text>
      </HStack>
      <HStack className="items-center gap-4 justify-center">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-2"
        >
          <TouchableOpacity
            className={classNames(
              "px-2 py-2 items-center justify-center rounded-xl mr-4 flex flex-row gap-2 bg-secondary-100 border border-border-100",
              {
                "opacity-50": !canEditTask,
              },
            )}
            onPress={onPickPhotoAttachments}
            disabled={!canEditTask}
          >
            <AntDesign name="camerao" size={18} color="gray" />
            <Text className="text-typography-600 font-geist">
              {t("task.photo")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            className={classNames(
              "px-2 py-2 items-center justify-center rounded-xl mr-4 flex flex-row gap-2 bg-secondary-100 border border-border-100",
              {
                "opacity-50": !canEditTask,
              },
            )}
            onPress={onPickFileAttachments}
            disabled={!canEditTask}
          >
            <Ionicons name="document-text-outline" size={18} color="gray" />
            <Text className="text-typography-600 font-geist">
              {t("task.file", { defaultValue: "File" })}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </HStack>
      {!!taskAttachments.length && (
        <View
          style={{
            marginHorizontal: -8,
            paddingHorizontal: 8,
            paddingVertical: 6,
          }}
          onTouchStart={() => onAttachmentStripDraggingChange(true)}
          onTouchEnd={() => onAttachmentStripDraggingChange(false)}
          onTouchCancel={() => onAttachmentStripDraggingChange(false)}
        >
          <FlatList
            ref={attachmentListRef}
            horizontal
            data={taskAttachments}
            showsHorizontalScrollIndicator={false}
            className="py-2"
            onLayout={handleAttachmentStripLayout}
            onContentSizeChange={(contentWidth) => {
              setStripContentWidth(contentWidth);
            }}
            onScroll={handleAttachmentStripScroll}
            scrollEventThrottle={16}
            onScrollBeginDrag={() => onAttachmentStripDraggingChange(true)}
            onScrollEndDrag={() => onAttachmentStripDraggingChange(false)}
            onMomentumScrollEnd={() => onAttachmentStripDraggingChange(false)}
            onTouchEnd={() => onAttachmentStripDraggingChange(false)}
            onTouchCancel={() => onAttachmentStripDraggingChange(false)}
            keyExtractor={(item) => `${item.source}-${item.id}`}
            nestedScrollEnabled
            directionalLockEnabled
            ItemSeparatorComponent={() => <Box className="w-3" />}
            contentContainerStyle={{ paddingRight: 4 }}
            renderItem={({ item: attachment }) => {
              const thumbnailUri = attachmentThumbnailMap[attachment.id];
              const canPreview = !!thumbnailUri;
              const isVideoAttachment = isVideoMimeType(attachment.mimeType);
              const isPdfAttachment = isPdfMimeType(attachment.mimeType);
              const attachmentDisplayName =
                attachment.fileName || t("task.file", { defaultValue: "File" });

              return (
                <Box className="w-[80px]">
                  <Box className="relative w-[80px] h-[80px]">
                    {attachment.source !== "chat" && canEditTask && (
                      <HStack className="absolute top-1 right-[-5px] z-10">
                        <TouchableOpacity
                          onPress={() => onRemoveAttachment(attachment)}
                          className="bg-[#E6E6E7] rounded-full p-[6px]"
                        >
                          <EvilIcons name="close" size={16} color="gray" />
                        </TouchableOpacity>
                      </HStack>
                    )}
                    <TouchableOpacity
                      className="justify-start items-center"
                      onPress={() => onOpenAttachmentPreview(attachment)}
                    >
                      {canPreview && isPdfAttachment ? (
                        <Box className="w-[80px] h-[80px] rounded-lg overflow-hidden bg-secondary-50">
                          <Pdf
                            source={{ uri: thumbnailUri }}
                            page={1}
                            singlePage
                            enablePaging={false}
                            style={StyleSheet.absoluteFillObject}
                            trustAllCerts={false}
                          />
                        </Box>
                      ) : canPreview ? (
                        <Image
                          source={{ uri: thumbnailUri }}
                          resizeMode="cover"
                          className="w-full aspect-square rounded-lg"
                        />
                      ) : (
                        <Box className="w-[80px] h-[80px] rounded-lg border border-border-200 items-center justify-center bg-secondary-50">
                          <Ionicons
                            name={getAttachmentIconName(attachment.mimeType)}
                            size={22}
                            color="#737373"
                          />
                        </Box>
                      )}
                      {isVideoAttachment && (
                        <Box className="absolute inset-0 items-center justify-center">
                          <Box className="w-7 h-7 rounded-full bg-black/50 items-center justify-center">
                            <Ionicons name="play" size={14} color="white" />
                          </Box>
                        </Box>
                      )}
                    </TouchableOpacity>
                  </Box>
                  <Text
                    className="text-[10px] text-typography-500 mt-1 px-1 text-center"
                    numberOfLines={1}
                    ellipsizeMode="middle"
                  >
                    {attachmentDisplayName}
                  </Text>
                </Box>
              );
            }}
          />
          {showLeftIndicator && (
            <TouchableOpacity
              style={{ position: "absolute", left: 2, top: 34 }}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              onPressIn={() => onAttachmentStripDraggingChange(true)}
              onPressOut={() => onAttachmentStripDraggingChange(false)}
              onPress={() => scrollAttachmentsByStep(-1)}
            >
              <Box className="w-10 h-10 rounded-full items-center justify-center bg-black/45">
                <Ionicons name="chevron-back" size={22} color="white" />
              </Box>
            </TouchableOpacity>
          )}
          {showRightIndicator && (
            <TouchableOpacity
              style={{ position: "absolute", right: 2, top: 34 }}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              onPressIn={() => onAttachmentStripDraggingChange(true)}
              onPressOut={() => onAttachmentStripDraggingChange(false)}
              onPress={() => scrollAttachmentsByStep(1)}
            >
              <Box className="w-10 h-10 rounded-full items-center justify-center bg-black/45">
                <Ionicons name="chevron-forward" size={22} color="white" />
              </Box>
            </TouchableOpacity>
          )}
        </View>
      )}
    </Box>
  );
};

export default TaskAttachmentsSection;
