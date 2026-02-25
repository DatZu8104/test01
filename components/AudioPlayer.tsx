import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useRef } from "react";
import { LayoutChangeEvent, TouchableOpacity, View } from "react-native";

import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { PauseIcon, PlayIcon } from "lucide-react-native";

interface AudioPlayerProps {
  audioUrl: string;
  fileName?: string;
}

const AudioPlayer = ({ audioUrl, fileName }: AudioPlayerProps) => {
  const player = useAudioPlayer(audioUrl);
  const status = useAudioPlayerStatus(player);
  const progressBarWidth = useRef<number>(200);

  const duration = status.duration ?? 0;
  const currentTime = status.currentTime ?? 0;
  const isPlaying = status.playing ?? false;

  const hasFinished = duration > 0 && currentTime >= duration - 0.05;

  const shouldShowPlayIcon = hasFinished || !isPlaying;

  const togglePlayPause = () => {
    if (isPlaying && !hasFinished) {
      player.pause();
    } else {
      if (hasFinished) {
        player.seekTo(0);
      }
      player.play();
    }
  };

  const formatTime = (seconds: number): string => {
    if (isNaN(seconds) || !isFinite(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  const handleProgressBarLayout = (event: LayoutChangeEvent) => {
    progressBarWidth.current = event.nativeEvent.layout.width;
  };

  const handleSeek = (event: any) => {
    const { locationX } = event.nativeEvent;
    const seekPercentage = locationX / progressBarWidth.current;
    const seekTime = seekPercentage * duration;

    if (seekTime >= 0 && seekTime <= duration && duration > 0) {
      player.seekTo(seekTime);
    }
  };

  return (
    <Box className="bg-[#C7EBFC] rounded-[19px] p-2" style={{ minWidth: 200 }}>
      {fileName && (
        <Text className="text-[#000000E0] text-[14px] font-[400] mb-2">
          {fileName}
        </Text>
      )}
      <Box className="flex-row items-center gap-3">
        <TouchableOpacity onPress={togglePlayPause}>
          <Box className="w-10 h-10 rounded-full bg-[#0DA6F2] items-center justify-center">
            {shouldShowPlayIcon ? (
              <PlayIcon size={20} color="white" fill="white" />
            ) : (
              <PauseIcon size={20} color="white" fill="white" />
            )}
          </Box>
        </TouchableOpacity>

        <Box className="flex-1 gap-y-1">
          <TouchableOpacity
            activeOpacity={1}
            onPress={handleSeek}
            className="w-full"
          >
            <View
              onLayout={handleProgressBarLayout}
              className="h-1 bg-[#00000040] rounded-full overflow-hidden"
            >
              <Box
                className="h-full bg-[#0DA6F2] rounded-full"
                style={{ width: `${progress}%` }}
              />
            </View>
          </TouchableOpacity>

          <Box className="flex-row justify-between">
            <Text className="text-[#000000E0] text-[12px] font-[400]">
              {formatTime(currentTime)}
            </Text>
            <Text className="text-[#000000E0] text-[12px] font-[400]">
              {formatTime(duration)}
            </Text>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default AudioPlayer;
