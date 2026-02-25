import cameraIcon from "@/assets/images/camera.png";
import craneIcon from "@/assets/images/crane.png";
import hashtagIcon from "@/assets/images/hashtag.png";
import redPinIcon from "@/assets/images/red-pin.png";
import { TFunction } from "i18next";
import { ImageSourcePropType } from "react-native";
export enum CreateProjectStage {
  PROJECT_TITLE = "project_title",
  PROJECT_ADDRESS = "project_address",
  PROJECT_CODE = "project_code",
  PROJECT_IMAGE = "project_image",
  PROJECT_CREATE = "PROJECT_CREATE",
}
export interface CommonStepFormProps {
  stepNumber: number;
  stepTitle: string;
  stepDescription: string;
  stepIconResource: ImageSourcePropType;
  stepPlaceholder: string;
  totalSteps: number;
  maxLength?: number;
  minLength?: number;
}
export interface CreateProjectFlowState {
  currentStage: CreateProjectStage;
  formData: {
    projectTitle: string;
    projectAddress: string;
    projectCode: string;
  };
  isLoading: boolean;
  errors: {
    projectCode?: string;
  };
}
export const getStepFormProps = (
  stage: CreateProjectStage,
  t: TFunction,
): CommonStepFormProps => {
  switch (stage) {
    case CreateProjectStage.PROJECT_TITLE:
      return {
        stepNumber: 1,
        stepTitle: t("project:createProject.steps.projectTitle.title"),
        stepDescription: t(
          "project:createProject.steps.projectTitle.description",
        ),
        stepIconResource: craneIcon,
        stepPlaceholder: t(
          "project:createProject.steps.projectTitle.placeholder",
        ),
        totalSteps: 4,
        maxLength: 25,
        minLength: 1,
      };
    case CreateProjectStage.PROJECT_ADDRESS:
      return {
        stepNumber: 2,
        stepTitle: t("project:createProject.steps.projectAddress.title"),
        stepDescription: t(
          "project:createProject.steps.projectAddress.description",
        ),
        stepIconResource: redPinIcon,
        stepPlaceholder: t(
          "project:createProject.steps.projectAddress.placeholder",
        ),
        totalSteps: 4,
        maxLength: 1000,
        minLength: 0,
      };
    case CreateProjectStage.PROJECT_CODE:
      return {
        stepNumber: 3,
        stepTitle: t("project:createProject.steps.projectCode.title"),
        stepDescription: t(
          "project:createProject.steps.projectCode.description",
        ),
        stepIconResource: hashtagIcon,
        stepPlaceholder: t(
          "project:createProject.steps.projectCode.placeholder",
        ),
        totalSteps: 4,
        maxLength: 4,
        minLength: 3,
      };
    case CreateProjectStage.PROJECT_IMAGE:
      return {
        stepNumber: 4,
        stepTitle: t("project:createProject.steps.projectImage.title"),
        stepDescription: t(
          "project:createProject.steps.projectImage.description",
        ),
        stepIconResource: cameraIcon,
        stepPlaceholder: t(
          "project:createProject.steps.projectImage.placeholder",
        ),
        totalSteps: 4,
      };
    default:
      return {
        stepNumber: 1,
        stepTitle: t("project:createProject.steps.projectTitle.title"),
        stepDescription: t(
          "project:createProject.steps.projectTitle.description",
        ),
        stepIconResource: craneIcon,
        stepPlaceholder: t(
          "project:createProject.steps.projectTitle.placeholder",
        ),
        totalSteps: 4,
        maxLength: 25,
        minLength: 1,
      };
  }
};
