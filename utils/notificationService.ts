import notifee, { AndroidStyle } from '@notifee/react-native';
import messaging from '@react-native-firebase/messaging';
import { Platform } from 'react-native';

messaging().setBackgroundMessageHandler(async (remoteMessage) => {
  if (remoteMessage.data?.sendbird) {
    try {
      const sbData = JSON.parse(remoteMessage.data.sendbird as string);
      
      const channelUrl = sbData.channel?.channel_url || 'default_conversation';
      const senderName = sbData.sender?.name || 'Someone';
      const messageText = sbData.message || '';
      const groupName = sbData.channel?.name || '';
      const isGroup = !!groupName && groupName !== senderName;

      // 1. HIỂN THỊ TIN NHẮN CHI TIẾT (Child Notification)
      // Để không bị lặp tên group, Child chỉ giữ Title là tên người gửi
      await notifee.displayNotification({
        id: remoteMessage.messageId || Date.now().toString(),
        title: senderName, // Chỉ hiện tên người gửi để tránh lặp lại tên Group
        body: messageText,
        android: {
          channelId: 'chat_messages',
          groupId: channelUrl, // Khóa để Android gom vào túi
          pressAction: { id: 'default', launchActivity: 'default' },
          style: {
            type: AndroidStyle.MESSAGING,
            person: { name: senderName },
            messages: [{ text: messageText, timestamp: Date.now() }],
            // KHÔNG truyền title vào đây để tránh lỗi 'expected string' và lặp tiêu đề
          },
        },
        ios: {
          threadId: channelUrl, // Khóa gom nhóm iOS
          subtitle: isGroup ? groupName : undefined, // iOS hiện tên group nhỏ ở dưới
        },
      });

      // 2. HIỂN THỊ VỎ BỌC (Summary Notification - Header duy nhất)
      // Đây chính là nơi giữ "Tên Group" duy nhất cho cả cụm
      if (Platform.OS === 'android') {
        await notifee.displayNotification({
          id: channelUrl, // ID cố định theo channel để cập nhật Header
          title: isGroup ? groupName : senderName, // Tên Group xuất hiện ở Header
          android: {
            channelId: 'chat_messages',
            groupId: channelUrl,
            groupSummary: true, // Lệnh gom nhóm: Tên Group chỉ hiện 1 lần ở Header
            pressAction: { id: 'default', launchActivity: 'default' },
          },
        });
      }

    } catch (e) {
      console.error("Lỗi push:", e);
    }
  }
});