import CustomIcon from "@/components/CustomIcon/CustomIcon";
import SafeAreaViewWrapper from "@/components/SafeAreaViewWrapper";
import { VStack } from "@/components/ui/vstack";
import {
  MediaDateRangeFilter,
  MediaFilter,
  MediaTypeFilter,
  useMediaFilter,
} from "@/context/MediaFilterContext";
import { projectState } from "@/recoil/projectState";
import moment from "moment";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useRecoilValue } from "recoil";
import DatePickerBottomSheet from "./DatePickerBottomSheet";
import FloatingActionButton from "./FloatingActionButton";
import MediaContentFilter from "./MediaContentFilter";
import MediaDateFilterSection from "./MediaDateFilterSection";

type MediaFilterModalProps = {
  visible: boolean;
  onClose: () => void;
};

const MediaFilterModal = ({ visible, onClose }: MediaFilterModalProps) => {
  const { t } = useTranslation("project");
  const window = Dimensions.get("window");
  const project = useRecoilValue(projectState);
  const projectCreatedAt = project?.createdAt;
  const [showCustomFromDatePicker, setShowCustomFromDatePicker] =
    useState(false);
  const [showCustomToDatePicker, setShowCustomToDatePicker] = useState(false);
  const { mediaFilter, setMediaFilter } = useMediaFilter();
  const [localMediaFilter, setLocalMediaFilter] =
    useState<MediaFilter>(mediaFilter);

  useEffect(() => {
    if (visible) {
      setLocalMediaFilter({
        ...mediaFilter,
        customFrom:
          mediaFilter.customFrom ??
          (projectCreatedAt
            ? moment(projectCreatedAt).startOf("day").toDate()
            : null),
        customTo: mediaFilter.customTo ?? moment().endOf("day").toDate(),
      });
    }
  }, [visible, mediaFilter, projectCreatedAt]);

  const resetFilter = () => {
    // Reset modal filters
    setLocalMediaFilter((prev) => ({
      ...prev,
      type: MediaTypeFilter.ALL,
      dateRange: MediaDateRangeFilter.ANY_TIME,
      customFrom: projectCreatedAt
        ? moment(projectCreatedAt).startOf("day").toDate()
        : null,
      customTo: moment().endOf("day").toDate(),
    }));
  };
  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
      animationType="slide"
      transparent={true}
    >
      <View
        className="flex-1 justify-end"
        style={{
          backgroundColor: "rgba(0, 0, 0, 0.3)",
          width: window.width,
          height: window.height,
        }}
      >
        <SafeAreaViewWrapper
          style={{
            backgroundColor: "#F6F6F6",
            height: "55%",
            width: "100%",
            borderTopLeftRadius: 10,
            borderTopRightRadius: 10,
            overflow: "hidden",
            backdropFilter: "blur(10px)",
          }}
        >
          <VStack className="bg-white border-b border-[#E6E6E6]">
            <View className="flex-row items-center justify-between px-6 py-3">
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  resetFilter();
                }}
              >
                <Text className="font-medium text-lg text-[#007AFF]">
                  {t("info.filterModal.reset")}
                </Text>
              </Pressable>
              <Text className="font-medium text-lg text-black">
                {t("info.filterModal.title")}
              </Text>
              <Pressable onPress={onClose} accessibilityRole="button">
                <CustomIcon name="x-icon" size={20} color="black" />
              </Pressable>
            </View>
          </VStack>
          <View className="flex-1 relative">
            <ScrollView className="py-5 px-6">
              <View className="border-b border-[#E6E6E6] mb-4">
                <Text className="font-semibold text-base text-black mb-3">
                  {t("info.filterModal.mediaContent")}
                </Text>
                <MediaContentFilter
                  mediaType={localMediaFilter.type}
                  onTypeChange={(type) =>
                    setLocalMediaFilter({ ...localMediaFilter, type })
                  }
                />
              </View>

              <MediaDateFilterSection
                title={t("info.filterModal.creationRange")}
                activeOption={localMediaFilter.dateRange}
                onOptionChange={(dateRange: MediaDateRangeFilter) =>
                  setLocalMediaFilter({ ...localMediaFilter, dateRange })
                }
                startDate={localMediaFilter.customFrom}
                endDate={localMediaFilter.customTo}
                onStartDatePress={() => setShowCustomFromDatePicker(true)}
                onEndDatePress={() => setShowCustomToDatePicker(true)}
                t={t}
              />
              {/* Spacer for bottom of the screen */}
              <View className="h-20" />
            </ScrollView>
            <FloatingActionButton
              label={t("info.filterModal.applyFilter")}
              onPress={() => {
                setMediaFilter(localMediaFilter);
                onClose();
              }}
            />
          </View>
        </SafeAreaViewWrapper>
      </View>
      <DatePickerBottomSheet
        visible={showCustomFromDatePicker}
        value={localMediaFilter.customFrom}
        onClose={() => setShowCustomFromDatePicker(false)}
        onChange={(date) =>
          setLocalMediaFilter({
            ...localMediaFilter,
            customFrom: date,
            dateRange: MediaDateRangeFilter.CUSTOM,
          })
        }
      />
      <DatePickerBottomSheet
        visible={showCustomToDatePicker}
        value={localMediaFilter.customTo}
        onClose={() => setShowCustomToDatePicker(false)}
        onChange={(date) =>
          setLocalMediaFilter({
            ...localMediaFilter,
            customTo: date,
            dateRange: MediaDateRangeFilter.CUSTOM,
          })
        }
      />
    </Modal>
  );
};

export default MediaFilterModal;
