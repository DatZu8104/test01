import CustomIcon from "@/components/CustomIcon/CustomIcon";
import SafeAreaViewWrapper from "@/components/SafeAreaViewWrapper";
import { VStack } from "@/components/ui/vstack";
import {
  DateFilterType,
  TaskFilter,
  TaskStatusFilter,
  useTaskFilter,
} from "@/context/TaskFilterContext";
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
import DateFilterSection from "./DateFilterSection";
import DatePickerBottomSheet from "./DatePickerBottomSheet";
import FilterButton from "./FilterButton";
import FilterDropdown from "./FilterDropdown";
import { FilterDropdownType, UserModalType } from "./filterTypes";
import FloatingActionButton from "./FloatingActionButton";
import UserSelectionModal from "./UserSelectionModal";
type TaskFilterModalProps = {
  visible: boolean;
  onClose: () => void;
};
const TaskFilterModal = ({ visible, onClose }: TaskFilterModalProps) => {
  const { t } = useTranslation("project");
  const window = Dimensions.get("window");
  const project = useRecoilValue(projectState);
  const projectCreatedAt = project?.createdAt;
  const [
    showCustomDueDateStartDatePicker,
    setShowCustomDueDateStartDatePicker,
  ] = useState(false);
  const [showCustomDueDateEndDatePicker, setShowCustomDueDateEndDatePicker] =
    useState(false);
  const [
    showCustomCreationDateStartDatePicker,
    setShowCustomCreationDateStartDatePicker,
  ] = useState(false);
  const [
    showCustomCreationDateEndDatePicker,
    setShowCustomCreationDateEndDatePicker,
  ] = useState(false);
  const { taskFilterContext, setTaskFilterContext } = useTaskFilter();
  const [showAssigneeModal, setShowAssigneeModal] = useState(false);
  const [showCreatedByModal, setShowCreatedByModal] = useState(false);
  const [showTaskCategoryModal, setShowTaskCategoryModal] = useState(false);
  const [taskFilter, setTaskFilter] = useState<TaskFilter>(taskFilterContext);

  useEffect(() => {
    if (visible) {
      setTaskFilter(taskFilterContext);
    }
  }, [visible, taskFilterContext]);
  const resetFilter = () => {
    const resetValues: TaskFilter = {
      status: TaskStatusFilter.ALL,
      dueDate: null,
      creationDate: null,
      assignees: [],
      createdBy: [],
      taskCategories: [],
      customDueDateStart: moment(projectCreatedAt).startOf("day").toDate(),
      customDueDateEnd: null,
      customCreationDateStart: moment(projectCreatedAt).startOf("day").toDate(),
      customCreationDateEnd: moment().endOf("day").toDate(),
    };
    setTaskFilter(resetValues);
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
            height: "92%",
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
          <View className="flex-1 relative ">
            <ScrollView className="py-5 px-6">
              <View className="border-b border-[#E6E6E6] mb-4">
                <Text className="font-semibold text-base text-black mb-3">
                  {t("info.filterModal.showCompletedTasks")}
                </Text>
                <View className="border-[#D3D3D3] rounded-lg border w-full flex-row items-center justify-around bg-white mb-5 ">
                  <FilterButton
                    label={t("info.filterModal.showAll")}
                    isActive={taskFilter.status === TaskStatusFilter.ALL}
                    onPress={() =>
                      setTaskFilter({
                        ...taskFilter,
                        status: TaskStatusFilter.ALL,
                      })
                    }
                  />
                  <FilterButton
                    label={t("info.filterModal.completed")}
                    isActive={taskFilter.status === TaskStatusFilter.COMPLETED}
                    onPress={() =>
                      setTaskFilter({
                        ...taskFilter,
                        status: TaskStatusFilter.COMPLETED,
                      })
                    }
                  />
                  <FilterButton
                    label={t("info.filterModal.uncompleted")}
                    isActive={
                      taskFilter.status === TaskStatusFilter.UNCOMPLETED
                    }
                    onPress={() =>
                      setTaskFilter({
                        ...taskFilter,
                        status: TaskStatusFilter.UNCOMPLETED,
                      })
                    }
                  />
                </View>
              </View>
              <FilterDropdown
                label={t("info.filterModal.assignee")}
                placeholder={t("info.filterModal.allUsers")}
                onPress={() => setShowAssigneeModal(true)}
                selectedUsers={taskFilter.assignees.map(
                  (assignee) => assignee.display_name,
                )}
                type={FilterDropdownType.USER}
              />
              <FilterDropdown
                label={t("info.filterModal.createdBy")}
                placeholder={t("info.filterModal.allUsers")}
                onPress={() => setShowCreatedByModal(true)}
                selectedUsers={taskFilter.createdBy.map(
                  (createdBy) => createdBy.display_name,
                )}
                type={FilterDropdownType.USER}
              />
              <FilterDropdown
                label={t("info.filterModal.taskCategory")}
                placeholder={t("info.filterModal.allCategories")}
                onPress={() => setShowTaskCategoryModal(true)}
                selectedTaskCategories={taskFilter.taskCategories}
                type={FilterDropdownType.TASK_CATEGORY}
              />
              <DateFilterSection
                title={t("info.filterModal.dueDate")}
                activeOption={taskFilter.dueDate}
                onOptionChange={(date) =>
                  setTaskFilter({ ...taskFilter, dueDate: date })
                }
                startDate={taskFilter.customDueDateStart}
                endDate={taskFilter.customDueDateEnd}
                onStartDatePress={() =>
                  setShowCustomDueDateStartDatePicker(true)
                }
                onEndDatePress={() => setShowCustomDueDateEndDatePicker(true)}
                t={t}
                type={DateFilterType.DUE_DATE}
              />

              <DateFilterSection
                title={t("info.filterModal.creationDate")}
                activeOption={taskFilter.creationDate}
                onOptionChange={(date) =>
                  setTaskFilter({ ...taskFilter, creationDate: date })
                }
                startDate={taskFilter.customCreationDateStart}
                endDate={taskFilter.customCreationDateEnd}
                onStartDatePress={() =>
                  setShowCustomCreationDateStartDatePicker(true)
                }
                onEndDatePress={() =>
                  setShowCustomCreationDateEndDatePicker(true)
                }
                t={t}
                type={DateFilterType.CREATION_DATE}
              />
              {/* Spacer for bottom of the screen */}
              <View className="h-20" />
            </ScrollView>
            <FloatingActionButton
              label={t("info.filterModal.applyFilter")}
              onPress={() => {
                setTaskFilterContext(taskFilter);
                onClose();
              }}
            />
          </View>
        </SafeAreaViewWrapper>
      </View>
      <DatePickerBottomSheet
        visible={showCustomDueDateStartDatePicker}
        value={taskFilter.customDueDateStart}
        onClose={() => setShowCustomDueDateStartDatePicker(false)}
        onChange={(date) =>
          setTaskFilter({ ...taskFilter, customDueDateStart: date })
        }
      />
      <DatePickerBottomSheet
        visible={showCustomDueDateEndDatePicker}
        value={taskFilter.customDueDateEnd}
        onClose={() => setShowCustomDueDateEndDatePicker(false)}
        onChange={(date) =>
          setTaskFilter({ ...taskFilter, customDueDateEnd: date })
        }
      />
      <DatePickerBottomSheet
        visible={showCustomCreationDateStartDatePicker}
        value={taskFilter.customCreationDateStart}
        onClose={() => setShowCustomCreationDateStartDatePicker(false)}
        onChange={(date) =>
          setTaskFilter({ ...taskFilter, customCreationDateStart: date })
        }
      />
      <DatePickerBottomSheet
        visible={showCustomCreationDateEndDatePicker}
        value={taskFilter.customCreationDateEnd}
        onClose={() => setShowCustomCreationDateEndDatePicker(false)}
        onChange={(date) =>
          setTaskFilter({ ...taskFilter, customCreationDateEnd: date })
        }
      />
      {showAssigneeModal && (
        <UserSelectionModal
          visible={showAssigneeModal}
          type={UserModalType.ASSIGNEE}
          onClose={() => setShowAssigneeModal(false)}
          onSelectUser={(users) =>
            setTaskFilter({ ...taskFilter, assignees: users })
          }
          selectedUsers={taskFilter.assignees}
        />
      )}
      {showCreatedByModal && (
        <UserSelectionModal
          visible={showCreatedByModal}
          type={UserModalType.CREATED_BY}
          onClose={() => setShowCreatedByModal(false)}
          onSelectUser={(users) =>
            setTaskFilter({ ...taskFilter, createdBy: users })
          }
          selectedUsers={taskFilter.createdBy}
        />
      )}
      {showTaskCategoryModal && (
        <UserSelectionModal
          visible={showTaskCategoryModal}
          type={UserModalType.TASK_CATEGORY}
          onClose={() => setShowTaskCategoryModal(false)}
          onSelectTaskCategories={(categories) =>
            setTaskFilter({ ...taskFilter, taskCategories: categories })
          }
          selectedTaskCategories={taskFilter.taskCategories}
        />
      )}
    </Modal>
  );
};

export default TaskFilterModal;
