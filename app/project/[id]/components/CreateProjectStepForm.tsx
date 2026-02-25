import { ImagePickerAsset } from "expo-image-picker";
import React from "react";
import { useTranslation } from "react-i18next";

import useKeyboardHeight from "@/hooks/useKeyboardHeight";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CommonStepFormProps,
  CreateProjectFlowState,
  CreateProjectStage,
  getStepFormProps,
} from "../types/create-project-flow";
import StepButton from "./StepButton";
import StepDescription from "./StepDescription";
import StepInput from "./StepInput";
import StepProgress from "./StepProgress";
interface CreateProjectStepFormProps {
  flowState: CreateProjectFlowState;
  onContinue: () => void;
  onChangeText?: (text: string) => void;
  value?: string;
  onImagePress?: () => void;
  selectedImage?: ImagePickerAsset | null;
  error?: string;
  onStreetViewPress?: () => void;
  isLoadingStreetView?: boolean;
  hasStreetViewError?: boolean;
  streetViewImage?: ImagePickerAsset | null;
  onDeleteStreetViewImage?: () => void;
}
const CreateProjectStepForm: React.FC<CreateProjectStepFormProps> = ({
  flowState,
  onContinue,
  onChangeText,
  value,
  onImagePress,
  selectedImage,
  error,
  onStreetViewPress,
  isLoadingStreetView = false,
  hasStreetViewError,
  streetViewImage,
  onDeleteStreetViewImage,
}) => {
  const { t } = useTranslation("project");
  const stage = flowState.currentStage;
  const formProps: CommonStepFormProps = getStepFormProps(stage, t);
  const isProjectAddress = stage === CreateProjectStage.PROJECT_ADDRESS;
  const isProjectImage = stage === CreateProjectStage.PROJECT_IMAGE;
  const maxLength = formProps.maxLength ?? 0;
  const minLength = formProps.minLength ?? 0;
  const keyboardHeight = useKeyboardHeight();
  const insets = useSafeAreaInsets();

  // Button disabled logic
  const isBtnDisabled = isProjectAddress
    ? false // Address is optional
    : isProjectImage
      ? !selectedImage && !streetViewImage // Enable if either image exists
      : !value || value.length < minLength || !!error; // Other stages
  return (
    <View
      className="flex-1"
      style={{ paddingBottom: insets.bottom + keyboardHeight }}
    >
      <View className="flex-1 px-6 pt-9">
        <StepProgress
          stepNumber={formProps.stepNumber}
          totalSteps={formProps.totalSteps}
        />
        <StepDescription
          stepIconSource={formProps.stepIconResource}
          stepTitle={formProps.stepTitle}
          stepDescription={formProps.stepDescription}
        />

        <StepInput
          placeholder={formProps.stepPlaceholder}
          addressValue={flowState.formData.projectAddress}
          stage={stage}
          value={value}
          onChangeText={onChangeText}
          maxLength={maxLength}
          onImagePress={onImagePress}
          selectedImage={selectedImage}
          error={error}
          onStreetViewPress={onStreetViewPress}
          isLoadingStreetView={isLoadingStreetView}
          hasStreetViewError={hasStreetViewError}
          streetViewImage={streetViewImage}
          onDeleteStreetViewImage={onDeleteStreetViewImage}
        />
      </View>

      <View className="px-6 pb-8">
        <StepButton onContinue={onContinue} isDisabled={isBtnDisabled} />
      </View>
    </View>
  );
};

export default CreateProjectStepForm;
