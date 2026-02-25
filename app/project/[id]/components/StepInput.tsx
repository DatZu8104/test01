import { ImagePickerAsset } from "expo-image-picker";
import React from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Image,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import AlertTriangleIcon from "@/components/svg/AlertTriangleIcon";
import XIcon from "@/components/svg/XIcon";
import { CreateProjectStage } from "../types/create-project-flow";
interface StepInputProps {
  placeholder: string;
  value?: string;
  onChangeText?: (text: string) => void;
  maxLength?: number;
  stage: CreateProjectStage;
  addressValue: string;
  onImagePress?: () => void | undefined;
  selectedImage?: ImagePickerAsset | null;
  error?: string;
  onStreetViewPress?: () => void;
  isLoadingStreetView?: boolean;
  hasStreetViewError?: boolean;
  streetViewImage?: ImagePickerAsset | null;
  onDeleteStreetViewImage?: () => void;
}
const StepInput: React.FC<StepInputProps> = ({
  placeholder,
  addressValue,
  value,
  onChangeText,
  maxLength,
  stage,
  onImagePress,
  selectedImage,
  error,
  onStreetViewPress,
  isLoadingStreetView = false,
  hasStreetViewError = false,
  streetViewImage,
  onDeleteStreetViewImage,
}) => {
  const { t } = useTranslation("project");
  const isAddressEmpty = addressValue.length === 0;
  const isProjectAddress = stage === CreateProjectStage.PROJECT_ADDRESS;
  const isProjectImage = stage === CreateProjectStage.PROJECT_IMAGE;
  const isProjectCode = stage === CreateProjectStage.PROJECT_CODE;

  // Disable upload when Street View image exists
  const isUploadDisabled = !!streetViewImage || isLoadingStreetView;
  // Disable Street View button when manual upload image exists
  const isStreetViewDisabled = !!selectedImage;
  const renderImageStreetView = (streetViewImage: ImagePickerAsset) => {
    return (
      <View className="items-center justify-center">
        <View style={{ width: 250 }} className="relative">
          <Image
            source={{ uri: streetViewImage.uri }}
            className="w-full rounded-xl border border-[#D3D3D3]"
            resizeMode="cover"
            style={{ aspectRatio: 1 }}
          />

          <TouchableOpacity
            className="absolute bg-[#BCBDBD] rounded-full p-1 z-10"
            style={{ top: -13, right: -13 }}
            onPress={onDeleteStreetViewImage}
          >
            <XIcon />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderLoadingStreetView = () => {
    return (
      <View className="justify-center items-center">
        <View className="w-[250px] h-[250px] rounded-xl border border-[#D3D3D3] bg-white justify-center items-center ">
          <ActivityIndicator size="small" color="#525252" />
        </View>
      </View>
    );
  };
  const renderErrorStreetView = () => {
    return (
      <View className="justify-center items-center">
        <View className="w-[250px] h-[250px] rounded-xl border border-[#D3D3D3] bg-white justify-center items-center py-14 px-12">
          <AlertTriangleIcon size={48} strokeColor="#DCDBDB" />
          <Text className="text-center text-[#525252] text-sm mt-1 font-normal">
            {t("createProject.streetView.errorMessage")}
          </Text>
        </View>
      </View>
    );
  };
  if (isProjectImage) {
    return (
      <>
        {!selectedImage ? (
          <TouchableOpacity
            className={`border border-dashed border-[#D3D3D3] rounded-3xl p-6 items-center justify-center mb-4 ${isAddressEmpty ? "h-52" : "h-32"} ${isUploadDisabled ? "bg-gray-100 opacity-50" : "bg-white"}`}
            onPress={onImagePress}
            disabled={isUploadDisabled || isLoadingStreetView}
          >
            <Image
              source={require("@/assets/images/grey-border-camera.png")}
              className="w-16 h-16"
            />
            <Text className="text-center text-[#525252] text-sm mb-3">
              {placeholder}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity className="mb-4" onPress={onImagePress}>
            <Image
              source={{ uri: selectedImage.uri }}
              className="w-[250px] rounded-xl mx-auto"
              resizeMode="cover"
              style={{ aspectRatio: 1 }} // Ensure square aspect ratio
            />
          </TouchableOpacity>
        )}

        {!isAddressEmpty && (
          <>
            <View className="flex-row items-center mb-4">
              <View className="flex-1 h-[1px] bg-[#D3D3D3]" />
              <Text className="text-[#A3A3A3] text-sm mx-3">
                {t("createProject.imageSeparator")}
              </Text>
              <View className="flex-1 h-[1px] bg-[#D3D3D3]" />
            </View>
            {isLoadingStreetView ? (
              renderLoadingStreetView()
            ) : streetViewImage && !hasStreetViewError ? (
              renderImageStreetView(streetViewImage)
            ) : hasStreetViewError ? (
              renderErrorStreetView()
            ) : (
              <TouchableOpacity
                className={`border border-[#D3D3D3] rounded-xl py-3 px-4 flex-row items-center justify-between ${isStreetViewDisabled || isLoadingStreetView ? "bg-gray-100 opacity-50" : "bg-white"}`}
                onPress={onStreetViewPress}
                disabled={isLoadingStreetView || isStreetViewDisabled}
              >
                <View className="flex-1 items-center">
                  <Text className="text-base font-normal text-[#525252] mb-1">
                    {t("createProject.generateFromStreetView")}
                  </Text>
                  <Text className="text-sm text-[#8C8C8C]" numberOfLines={1}>
                    {addressValue}
                  </Text>
                </View>
              </TouchableOpacity>
            )}
          </>
        )}
      </>
    );
  }

  return (
    <View>
      <TextInput
        className={`bg-white border ${error ? "border-red-500" : "border-[#D3D3D3]"} rounded-lg px-3 text-base ${isProjectCode ? "uppercase" : ""} ${isProjectAddress ? "h-24" : "h-10"}`}
        placeholder={placeholder}
        textAlignVertical={isProjectAddress ? "top" : "center"}
        multiline={isProjectAddress}
        numberOfLines={isProjectAddress ? 3 : 1}
        autoFocus={true}
        value={value}
        onChangeText={onChangeText}
        maxLength={maxLength}
        autoCapitalize={isProjectCode ? "characters" : "none"}
        autoCorrect={isProjectCode ? false : undefined}
        spellCheck={isProjectCode ? false : undefined}
        textContentType={isProjectCode ? "none" : undefined}
        keyboardType={isProjectCode ? "default" : undefined}
        style={{ lineHeight: 16 }}
      />
      {error && <Text className="text-red-500 text-sm mt-1 ml-1">{error}</Text>}
    </View>
  );
};

export default StepInput;
