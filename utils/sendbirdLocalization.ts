import type { StringSet } from "@sendbird/uikit-react-native";
import { createBaseStringSet } from "@sendbird/uikit-react-native";
import type { Locale } from "date-fns";
import { bn, enUS, ms, ta, zhCN } from "date-fns/locale";

// Map language codes to date-fns locales
// For languages not supported by date-fns, we fall back to enUS
const dateLocaleMap: Record<string, Locale> = {
  en: enUS,
  ta: ta, // Tamil - supported
  fil: enUS, // Filipino - not supported, fallback to English
  ms: ms, // Malay - supported
  my: enUS, // Myanmar - not supported, fallback to English
  bn: bn, // Bengali - supported
  yue: zhCN, // Cantonese uses Chinese locale
  "zh-CN": zhCN,
  id: enUS, // Indonesian - not supported by date-fns, fallback to English
};

/**
 * Converts i18next chat translations to Sendbird's StringSet format
 * @param languageCode - The current language code (e.g., 'en', 'ta', 'fil')
 * @param translations - The i18next translations object for the current language
 * @returns StringSet compatible with Sendbird UIKit
 */
export const createSendbirdStringSet = (
  languageCode: string,
  translations: any,
): StringSet => {
  const dateLocale = dateLocaleMap[languageCode] || enUS;
  const chat = translations?.chat || {};

  return createBaseStringSet({
    dateLocale,
    overrides: {
      LABELS: {
        USER_NO_NAME: chat.labels?.userNoName,
        CHANNEL_NO_MEMBERS: chat.labels?.channelNoMembers,
        PERMISSION_APP_NAME: chat.labels?.permissionAppName,
        PERMISSION_CAMERA: chat.labels?.permissionCamera,
        PERMISSION_DEVICE_STORAGE: chat.labels?.permissionDeviceStorage,
        PERMISSION_MICROPHONE: chat.labels?.permissionMicrophone,
        MESSAGE_UNAVAILABLE: chat.labels?.messageUnavailable,
        USER_BAR_ME_POSTFIX: chat.labels?.userBarMePostfix,
        USER_BAR_OPERATOR: chat.labels?.userBarOperator,
        REGISTER_AS_OPERATOR: chat.labels?.registerAsOperator,
        UNREGISTER_OPERATOR: chat.labels?.unregisterOperator,
        MUTE: chat.labels?.mute,
        UNMUTE: chat.labels?.unmute,
        BAN: chat.labels?.ban,
        UNBAN: chat.labels?.unban,
        CHANNEL_MESSAGE_LIST_FROZEN: chat.channelMessage?.listFrozen,
        CHANNEL_MESSAGE_COPY: chat.channelMessage?.copy,
        CHANNEL_MESSAGE_EDIT: chat.channelMessage?.edit,
        CHANNEL_MESSAGE_SAVE: chat.channelMessage?.save,
        CHANNEL_MESSAGE_DELETE: chat.channelMessage?.delete,
        CHANNEL_MESSAGE_REPLY: chat.channelMessage?.reply,
        CHANNEL_MESSAGE_THREAD: chat.channelMessage?.thread,
        CHANNEL_MESSAGE_DELETE_CONFIRM_TITLE:
          chat.channelMessage?.deleteConfirmTitle,
        CHANNEL_MESSAGE_DELETE_CONFIRM_OK: chat.channelMessage?.deleteConfirmOk,
        CHANNEL_MESSAGE_DELETE_CONFIRM_CANCEL:
          chat.channelMessage?.deleteConfirmCancel,
        CHANNEL_MESSAGE_FAILED_RETRY: chat.channelMessage?.failedRetry,
        CHANNEL_MESSAGE_FAILED_REMOVE: chat.channelMessage?.failedRemove,
        // @ts-ignore - Custom properties not in Sendbird types
        CHANNEL_MESSAGE_SHOW_TRANSLATION: chat.channelMessage?.showTranslation,
        // @ts-ignore - Custom properties not in Sendbird types
        CHANNEL_MESSAGE_HIDE_TRANSLATION: chat.channelMessage?.hideTranslation,
        CHANNEL_INPUT_ATTACHMENT_CAMERA_PHOTO:
          chat.channelInput?.attachmentCameraPhoto,
        CHANNEL_INPUT_ATTACHMENT_CAMERA_VIDEO:
          chat.channelInput?.attachmentCameraVideo,
        CHANNEL_INPUT_ATTACHMENT_PHOTO_LIBRARY:
          chat.channelInput?.attachmentPhotoLibrary,
        CHANNEL_INPUT_ATTACHMENT_FILES: chat.channelInput?.attachmentFiles,
        // @ts-ignore - Custom properties not in Sendbird types
        CHANNEL_INPUT_ATTACHMENT_SITEWALK:
          chat.channelInput?.attachmentSitewalk,
        // @ts-ignore - Custom properties not in Sendbird types
        CHANNEL_INPUT_CREATE_TASK: chat.channelInput?.createTask,
        CHANNEL_INPUT_PLACEHOLDER_ACTIVE: chat.channelInput?.placeholderActive,
        CHANNEL_INPUT_PLACEHOLDER_DISABLED:
          chat.channelInput?.placeholderDisabled,
        CHANNEL_INPUT_PLACEHOLDER_MUTED: chat.channelInput?.placeholderMuted,
        CHANNEL_INPUT_PLACEHOLDER_REPLY: chat.channelInput?.placeholderReply,
        CHANNEL_INPUT_PLACEHOLDER_REPLY_IN_THREAD:
          chat.channelInput?.placeholderReplyInThread,
        CHANNEL_INPUT_PLACEHOLDER_REPLY_TO_THREAD:
          chat.channelInput?.placeholderReplyToThread,
        CHANNEL_INPUT_EDIT_OK: chat.channelInput?.editOk,
        CHANNEL_INPUT_EDIT_CANCEL: chat.channelInput?.editCancel,
        VOICE_MESSAGE: chat.labels?.voiceMessage,
        VOICE_MESSAGE_INPUT_CANCEL: chat.voiceMessageInput?.cancel,
        SENT_A_PHOTO: chat.labels?.sentAPhoto,
        SENT_A_VIDEO: chat.labels?.sentAVideo,
      },
      GROUP_CHANNEL: {
        MESSAGE_BUBBLE_EDITED_POSTFIX: chat.channelMessage?.editedPostfix,
        MESSAGE_BUBBLE_UNKNOWN_TITLE: () => chat.channelMessage?.unknownTitle,
        MESSAGE_BUBBLE_UNKNOWN_DESC: () => chat.channelMessage?.unknownDesc,
      },
      GROUP_CHANNEL_SETTINGS: {
        HEADER_TITLE: chat.groupChannelSettings?.headerTitle,
        HEADER_RIGHT: chat.groupChannelSettings?.headerRight,
        MENU_MODERATION: chat.groupChannelSettings?.menuModeration,
        MENU_MEMBERS: chat.groupChannelSettings?.menuMembers,
        MENU_SEARCH: chat.groupChannelSettings?.menuSearch,
        MENU_LEAVE_CHANNEL: chat.groupChannelSettings?.menuLeaveChannel,
        MENU_NOTIFICATION: chat.groupChannelSettings?.menuNotification,
        MENU_NOTIFICATION_LABEL_ON:
          chat.groupChannelSettings?.menuNotificationLabelOn,
        MENU_NOTIFICATION_LABEL_OFF:
          chat.groupChannelSettings?.menuNotificationLabelOff,
        MENU_NOTIFICATION_LABEL_MENTION_ONLY:
          chat.groupChannelSettings?.menuNotificationLabelMentionOnly,
        DIALOG_CHANGE_NAME: chat.groupChannelSettings?.dialogChangeName,
        DIALOG_CHANGE_NAME_PROMPT_TITLE:
          chat.groupChannelSettings?.dialogChangeNamePromptTitle,
        DIALOG_CHANGE_NAME_PROMPT_PLACEHOLDER:
          chat.groupChannelSettings?.dialogChangeNamePromptPlaceholder,
        DIALOG_CHANGE_NAME_PROMPT_OK:
          chat.groupChannelSettings?.dialogChangeNamePromptOk,
        DIALOG_CHANGE_NAME_PROMPT_CANCEL:
          chat.groupChannelSettings?.dialogChangeNamePromptCancel,
        DIALOG_CHANGE_IMAGE: chat.groupChannelSettings?.dialogChangeImage,
        DIALOG_CHANGE_IMAGE_MENU_TITLE:
          chat.groupChannelSettings?.dialogChangeImageMenuTitle,
        DIALOG_CHANGE_IMAGE_MENU_CAMERA:
          chat.groupChannelSettings?.dialogChangeImageMenuCamera,
        DIALOG_CHANGE_IMAGE_MENU_PHOTO_LIBRARY:
          chat.groupChannelSettings?.dialogChangeImageMenuPhotoLibrary,
        // @ts-ignore - Custom property not in Sendbird types
        ERROR_EMPTY_CHANNEL_NAME:
          chat.groupChannelSettings?.errorEmptyChannelName,
      },
      GROUP_CHANNEL_LIST: {
        HEADER_TITLE: chat.groupChannelList?.headerTitle,
        TYPE_SELECTOR_HEADER_TITLE:
          chat.groupChannelList?.typeSelectorHeaderTitle,
        TYPE_SELECTOR_GROUP: chat.groupChannelList?.typeSelectorGroup,
        TYPE_SELECTOR_SUPER_GROUP:
          chat.groupChannelList?.typeSelectorSuperGroup,
        TYPE_SELECTOR_BROADCAST: chat.groupChannelList?.typeSelectorBroadcast,
        DIALOG_CHANNEL_LEAVE: chat.groupChannelList?.dialogChannelLeave,
      },
      GROUP_CHANNEL_CREATE: {
        HEADER_TITLE: chat.groupChannelCreate?.headerTitle,
      },
      GROUP_CHANNEL_INVITE: {
        HEADER_TITLE: chat.groupChannelInvite?.headerTitle,
      },
      GROUP_CHANNEL_MEMBERS: {
        HEADER_TITLE: chat.groupChannelMembers?.headerTitle,
      },
      GROUP_CHANNEL_MODERATION: {
        HEADER_TITLE: chat.groupChannelModeration?.headerTitle,
        MENU_OPERATORS: chat.groupChannelModeration?.menuOperators,
        MENU_MUTED_MEMBERS: chat.groupChannelModeration?.menuMutedMembers,
        MENU_BANNED_USERS: chat.groupChannelModeration?.menuBannedUsers,
        MENU_FREEZE_CHANNEL: chat.groupChannelModeration?.menuFreezeChannel,
      },
      GROUP_CHANNEL_OPERATORS: {
        HEADER_TITLE: chat.groupChannelOperators?.headerTitle,
      },
      GROUP_CHANNEL_MUTED_MEMBERS: {
        HEADER_TITLE: chat.groupChannelMutedMembers?.headerTitle,
      },
      GROUP_CHANNEL_BANNED_USERS: {
        HEADER_TITLE: chat.groupChannelBannedUsers?.headerTitle,
      },
      GROUP_CHANNEL_NOTIFICATIONS: {
        HEADER_TITLE: chat.groupChannelNotifications?.headerTitle,
        MENU_NOTIFICATIONS: chat.groupChannelNotifications?.menuNotifications,
        MENU_NOTIFICATIONS_DESC:
          chat.groupChannelNotifications?.menuNotificationsDesc,
        MENU_NOTIFICATIONS_OPTION_ALL:
          chat.groupChannelNotifications?.menuNotificationsOptionAll,
        MENU_NOTIFICATIONS_OPTION_MENTION_ONLY:
          chat.groupChannelNotifications?.menuNotificationsOptionMentionOnly,
      },
      MESSAGE_SEARCH: {
        HEADER_INPUT_PLACEHOLDER: chat.messageSearch?.headerInputPlaceholder,
        HEADER_RIGHT: chat.messageSearch?.headerRight,
      },
      PLACEHOLDER: {
        NO_BANNED_USERS: chat.placeholder?.noBannedUsers,
        NO_USERS: chat.placeholder?.noUsers,
        NO_CHANNELS: chat.placeholder?.noChannels,
        NO_MESSAGES: chat.placeholder?.noMessages,
        NO_MUTED_MEMBERS: chat.placeholder?.noMutedMembers,
        NO_MUTED_PARTICIPANTS: chat.placeholder?.noMutedParticipants,
        NO_RESULTS_FOUND: chat.placeholder?.noResultsFound,
        ERROR: {
          MESSAGE: chat.placeholder?.errorMessage,
          RETRY_LABEL: chat.placeholder?.errorRetryLabel,
        },
      },
      DIALOG: {
        ALERT_DEFAULT_OK: chat.dialog?.alertDefaultOk,
        ALERT_PERMISSIONS_TITLE: chat.dialog?.alertPermissionsTitle,
        ALERT_PERMISSIONS_OK: chat.dialog?.alertPermissionsOk,
        // @ts-ignore - Custom properties not in Sendbird types
        FILE_TOO_LARGE_TITLE: chat.dialog?.fileTooLargeTitle,
        // @ts-ignore - Custom properties not in Sendbird types
        FILE_TOO_LARGE_MESSAGE: chat.dialog?.fileTooLargeMessage,
        PROMPT_DEFAULT_OK: chat.dialog?.promptDefaultOk,
        PROMPT_DEFAULT_CANCEL: chat.dialog?.promptDefaultCancel,
        PROMPT_DEFAULT_PLACEHOLDER: chat.dialog?.promptDefaultPlaceholder,
      },
      TOAST: {
        COPY_OK: chat.toast?.copyOk,
        DOWNLOAD_START: chat.toast?.downloadStart,
        DOWNLOAD_OK: chat.toast?.downloadOk,
        DOWNLOAD_ERROR: chat.toast?.downloadError,
        OPEN_CAMERA_ERROR: chat.toast?.openCameraError,
        OPEN_FILES_ERROR: chat.toast?.openFilesError,
        OPEN_PHOTO_LIBRARY_ERROR: chat.toast?.openPhotoLibraryError,
        DELETE_MSG_ERROR: chat.toast?.deleteMsgError,
        RESEND_MSG_ERROR: chat.toast?.resendMsgError,
        SEND_MSG_ERROR: chat.toast?.sendMsgError,
        USER_MUTED_ERROR: chat.toast?.userMutedError,
        CHANNEL_FROZEN_ERROR: chat.toast?.channelFrozenError,
        UPDATE_MSG_ERROR: chat.toast?.updateMsgError,
        TURN_ON_NOTIFICATIONS_ERROR: chat.toast?.turnOnNotificationsError,
        TURN_OFF_NOTIFICATIONS_ERROR: chat.toast?.turnOffNotificationsError,
        LEAVE_CHANNEL_ERROR: chat.toast?.leaveChannelError,
        UNKNOWN_ERROR: chat.toast?.unknownError,
        GET_CHANNEL_ERROR: chat.toast?.getChannelError,
        FIND_PARENT_MSG_ERROR: chat.toast?.findParentMsgError,
        THREAD_PARENT_MESSAGE_DELETED_ERROR:
          chat.toast?.threadParentMessageDeletedError,
      },
      PROFILE_CARD: {
        BUTTON_MESSAGE: chat.profileCard?.buttonMessage,
        BODY_LABEL: chat.profileCard?.bodyLabel,
      },
    },
  });
};
