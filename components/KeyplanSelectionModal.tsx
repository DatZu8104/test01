import type { Keyplan } from "@/api/keyplans";
import AsyncImage from "@/components/AsyncImage";
import Input from "@/components/Input";
import SafeAreaViewWrapper from "@/components/SafeAreaViewWrapper";
import useGetKeyplan from "@/hooks/react-query/useGetKeyplan";
import { projectState } from "@/recoil/projectState";
import { MapPin } from "lucide-react-native";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  FlatList,
  Modal,
  Pressable,
  TouchableOpacity,
  View,
} from "react-native";
import { useRecoilValue } from "recoil";
import { Icon, SearchIcon } from "./ui/icon";
import { Text } from "./ui/text";
import { VStack } from "./ui/vstack";

type KeyplanSelectionModalProps = {
  visible: boolean;
  onClose: () => void;
  onSelectKeyplan: (keyplan: Keyplan) => void;
};

const KeyplanSelectionModal = ({
  visible,
  onClose,
  onSelectKeyplan,
}: KeyplanSelectionModalProps) => {
  const { t } = useTranslation("project");
  const project = useRecoilValue(projectState);
  const { data } = useGetKeyplan();
  const [keyplanSearchQuery, setKeyplanSearchQuery] = useState("");
  const window = Dimensions.get("window");

  const keyplans = (data?.keyplans || []).filter(
    ({ project_id: projectId }) => projectId === project?.jiraProjectId,
  );

  const filteredKeyplans = keyplans.filter((keyplan) =>
    keyplan.miscellaneous.filename
      .toLowerCase()
      .includes(keyplanSearchQuery.toLowerCase()),
  );

  const handleKeyplanSelect = (keyplan: Keyplan) => {
    onSelectKeyplan(keyplan);
    setKeyplanSearchQuery("");
  };

  const handleClose = () => {
    setKeyplanSearchQuery("");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      onRequestClose={handleClose}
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
            height: "92%",
            width: "100%",
            borderTopLeftRadius: 10,
            borderTopRightRadius: 10,
            overflow: "hidden",
            backdropFilter: "blur(10px)",
          }}
        >
          {" "}
          <VStack className="bg-white">
            <View className="flex-row items-center justify-between px-6 py-3">
              <Pressable accessibilityRole="button" onPress={handleClose}>
                <Text className="font-medium text-lg text-[#007AFF]">
                  {t("selectPlan.cancel")}
                </Text>
              </Pressable>
              <Text className="font-medium text-lg text-black">
                {t("selectPlan.title")}
              </Text>
              {/* Right Empty Space (same width as left button) */}
              <View className="w-12" />
            </View>
            <View className="px-6 pb-4 ">
              <Input
                placeholder={t("selectPlan.searchPlaceholder")}
                size="lg"
                icon={SearchIcon}
                fieldProps={{
                  value: keyplanSearchQuery,
                  onChangeText(text) {
                    setKeyplanSearchQuery(text);
                  },
                }}
              />
            </View>
          </VStack>
          <View className="flex-1 px-7 pt-2">
            <Text className="text-base font-normal text-[#737373] font-geist mb-2">
              {t("selectPlan.keyPlansLabel")}
            </Text>
            <FlatList
              key={`list_view_keyplans`}
              data={filteredKeyplans}
              columnWrapperClassName="justify-between mb-6"
              numColumns={2}
              keyExtractor={(item) => item.id}
              renderItem={(item) => {
                return (
                  <TouchableOpacity
                    onPress={() => {
                      handleKeyplanSelect(item.item);
                    }}
                    className="flex flex-col gap-1"
                  >
                    <AsyncImage
                      className="rounded-lg overflow-hidden border border-gray-300 flex-1"
                      style={{ height: 112 }}
                      widthPercentage={0.42}
                      source={{ uri: item.item.thumbnail }}
                      contentFit="fill"
                      objectKey={item.item.object_key}
                      sourceType="photo"
                    />
                    <VStack className="flex-row items-center gap-2 mt-2">
                      <Icon as={MapPin} size="sm" className="flex-shrink-0" />
                      <Text
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        className="text-base font-normal text-[#404040] font-geist flex-1"
                      >
                        {item.item.miscellaneous.filename}
                      </Text>
                    </VStack>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </SafeAreaViewWrapper>
      </View>
    </Modal>
  );
};

export default KeyplanSelectionModal;
