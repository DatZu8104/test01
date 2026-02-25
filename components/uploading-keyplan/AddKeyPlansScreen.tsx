import {
  Popover,
  PopoverBackdrop,
  PopoverBody,
  PopoverContent,
} from "@/components/ui/popover";
import * as DocumentPicker from "expo-document-picker";
import {
  FileCheck2,
  FileWarning,
  TrashIcon,
  Upload,
} from "lucide-react-native";
import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, TouchableOpacity, View } from "react-native";
import RulerIcon from "../svg/Ruler";
import { Box } from "../ui/box";
import { useRecoilValue } from "recoil";
import { keyplanUploadState } from "@/recoil/keyplanUploadState";

export interface PDFFile {
  id: string;
  name: string;
  size: number;
  uri: string;
  status: "pending" | "uploading" | "success" | "error";
  progress?: number;
}

interface AddKeyPlansScreenProps {
  files: PDFFile[];
  onFilesSelected: (files: any[]) => void;
  onRemoveFile: (id: string) => void;
  onRetryUpload: (id: string) => void;
}

export const AddKeyPlansScreen = ({
  files,
  onFilesSelected,
  onRemoveFile,
  onRetryUpload,
}: AddKeyPlansScreenProps) => {
  const { t } = useTranslation("keyplanUpload");
  const isKeyplanUploaded = useRecoilValue(keyplanUploadState);

  const pickDocuments = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/pdf",
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        return;
      }
      const files = result.assets || [result];
      onFilesSelected(files);
    } catch {}
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  return (
    <View className="p-6">
      {/* Header */}
      <View className="mb-4">
        <View className="flex-row items-center mb-2">
          <RulerIcon />
          <Text className="text-xl font-bold text-typography-900 ml-2">
            {t("addKeyPlans.title")}
          </Text>
        </View>
        <Box className="flex-row flex-wrap items-baseline mb-3 w-[250px]">
          <Text className="text-sm text-typography-600">
            {t("addKeyPlans.subtitle")}
          </Text>
          <Popover
            placement="bottom"
            size="sm"
            trigger={(triggerProps) => (
              <Pressable {...triggerProps} style={{ marginTop: 4 }}>
                <Text className="text-[12px] text-typography-600 underline">
                  {t("addKeyPlans.moreInfo")}
                </Text>
              </Pressable>
            )}
            className="mt-5"
          >
            <PopoverBackdrop
              style={{ backgroundColor: "rgba(0, 0, 0, 0.9)" }}
              animate={{ opacity: 0.9 }}
            />
            <PopoverContent className="w-[240px] bg-[#262627] p-6 pb-0 rounded-[20px]">
              <PopoverBody>
                <Text className="text-sm text-typography-100 mb-3">
                  {t("addKeyPlans.infoModal.description")}
                </Text>
                <Text className="text-sm text-typography-100 mb-2">
                  {t("addKeyPlans.infoModal.coverage")}
                </Text>
                <Text className="text-sm text-typography-100">
                  {t("addKeyPlans.infoModal.performance")}
                </Text>
              </PopoverBody>
            </PopoverContent>
          </Popover>
        </Box>
      </View>

      {/* Upload Area */}
      {files.length === 0 && (
        <TouchableOpacity
          onPress={pickDocuments}
          className="border border-dashed border-gray-300 rounded-2xl py-8 px-6 mb-6 items-center bg-white"
        >
          <Upload size={40} color="#d3d2d2" />
          <Text className="text-sm font-semibold text-typography-700 my-1">
            {t("addKeyPlans.uploadPdfs")}
          </Text>
          <Text className="text-[12px] text-typography-500">
            {t("addKeyPlans.maxFileSize")}
          </Text>
        </TouchableOpacity>
      )}

      {/* Info Tip */}
      {files.length === 0 && (
        <View className="bg-info-0 border border-info-200 rounded-xl p-4 mb-6">
          <Text className="text-xs text-info-700">
            <Text className="font-semibold text-[12px] text-info-700">
              {t("addKeyPlans.tip")}:{" "}
            </Text>
            {t("addKeyPlans.tipContent")}
          </Text>
        </View>
      )}

      {/* File List */}
      {files.length > 0 && (
        <View className="mb-6 bg-white border border-outline-100 rounded-xl overflow-hidden">
          {files.map((file, index) => (
            <View key={file.id}>
              <View className="flex-row items-center p-4">
                {/* File Icon */}
                <View
                  className={`w-10 h-10 rounded-lg items-center justify-center ${
                    file.status === "error"
                      ? "bg-error-50"
                      : file.status === "success"
                        ? "bg-success-50"
                        : "bg-info-50"
                  }`}
                >
                  {file.status === "error" ? (
                    <FileWarning size={20} color="#EF4444" />
                  ) : (
                    <FileCheck2
                      size={20}
                      color={file.status === "success" ? "#18542e" : "#2563EB"}
                    />
                  )}
                </View>

                {/* File Info */}
                <View className="flex-1 ml-3">
                  <Text className="text-sm font-medium text-typography-900 mb-1">
                    {file.name}
                  </Text>
                  {file.status === "error" ? (
                    <TouchableOpacity onPress={() => onRetryUpload(file.id)}>
                      <Text className="text-xs text-error-600 underline">
                        {t("addKeyPlans.uploadError")}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <Text className="text-xs text-typography-500">
                      {formatFileSize(file.size)}
                    </Text>
                  )}
                </View>

                {/* Remove Button */}
                <TouchableOpacity
                  onPress={() => onRemoveFile(file.id)}
                  className="ml-2 flex-row items-center gap-x-2"
                  disabled={isKeyplanUploaded}
                >
                  <TrashIcon size={12} color="#EF4444" />
                  <Text className="text-sm text-error-600">
                    {t("addKeyPlans.remove")}
                  </Text>
                </TouchableOpacity>
              </View>
              {/* Divider - không hiển thị cho item cuối cùng */}
              {index < files.length - 1 && (
                <View className="h-px bg-outline-100 mx-4" />
              )}
            </View>
          ))}
        </View>
      )}

      {files.length > 0 && (
        <TouchableOpacity
          onPress={pickDocuments}
          className="border border-dashed border-gray-300 rounded-2xl py-8 px-6 mb-6 items-center bg-white"
          disabled={isKeyplanUploaded}
        >
          <Upload size={40} color="#d3d2d2" />
          <Text className="text-sm font-semibold text-typography-700 my-1">
            {t("addKeyPlans.uploadMorePdfs")}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};
