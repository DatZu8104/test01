// Types for Project Invite Flow
export enum InviteStage {
  GRANT_ACCESS = "grant_access",
  SELECT_USERS = "select_users",
  ADD_TO_CHAT = "add_to_chat",
}

export enum ContactType {
  CONTACT = "contact",
  COLLABORATOR = "collaborator",
  NEW_CONTACT = "new_contact",
}

export interface Contact {
  id: string;
  name: string;
  phoneNumbers: string[];
  profileUrl?: string;
  type: ContactType;
}

export interface SelectedUser {
  id: string;
  name: string;
  phoneNumber: string;
  profileUrl?: string;
  type: ContactType;
}

export interface InviteFlowState {
  currentStage: InviteStage;
  contacts: Contact[];
  selectedUsers: SelectedUser[];
  selectedChats: string[];
  isLoading: boolean;
  error?: string;
}

export interface InviteFlowActions {
  setStage: (stage: InviteStage) => void;
  setContacts: (contacts: Contact[]) => void;
  setSelectedUsers: (users: SelectedUser[]) => void;
  addSelectedUser: (user: SelectedUser) => void;
  removeSelectedUser: (userId: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error?: string) => void;
  reset: () => void;
}
