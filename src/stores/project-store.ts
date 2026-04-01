import { create } from "zustand";
import type {
  ChangeType,
  OrgLevel,
  CreateOrgRole,
  CreateChangeDimension,
} from "@/types";

// --- Template data shape ---

export interface TemplateData {
  change_type: ChangeType;
  description_template: string;
  rationale_template: string;
  suggested_roles: { title: string; department: string; level: string }[];
  change_dimensions: {
    dimensionType: string;
    currentState_template: string;
    futureState_template: string;
  }[];
  prompt_overrides?: {
    additional_system_context?: string;
    industry_context?: string;
    methodology_preferences?: string;
  };
}

// --- Step data types ---

export interface Step1Data {
  name: string;
  changeType: ChangeType;
  description: string;
}

export interface Step2Data {
  strategicRationale: string;
  timelineStart: string;
  timelineEnd: string;
}

// --- Store shape ---

interface ProjectWizardState {
  currentStep: number;

  // Step 1
  step1: Step1Data;

  // Step 2
  step2: Step2Data;

  // Step 3
  roles: CreateOrgRole[];

  // Step 4
  changeDimensions: CreateChangeDimension[];

  // Template tracking
  templateId: string | null;

  // Actions
  setStep: (step: number) => void;
  updateStep1: (data: Partial<Step1Data>) => void;
  updateStep2: (data: Partial<Step2Data>) => void;
  addRole: (role: CreateOrgRole) => void;
  removeRole: (index: number) => void;
  updateRole: (index: number, data: Partial<CreateOrgRole>) => void;
  addChangeDimension: (dim: CreateChangeDimension) => void;
  removeChangeDimension: (index: number) => void;
  loadFromTemplate: (templateId: string, data: TemplateData) => void;
  resetWizard: () => void;
}

const initialState = {
  currentStep: 1,
  step1: {
    name: "",
    changeType: "mixed" as ChangeType,
    description: "",
  },
  step2: {
    strategicRationale: "",
    timelineStart: "",
    timelineEnd: "",
  },
  roles: [] as CreateOrgRole[],
  changeDimensions: [] as CreateChangeDimension[],
  templateId: null as string | null,
};

export const useProjectStore = create<ProjectWizardState>()((set) => ({
  ...initialState,

  setStep: (step) => set({ currentStep: step }),

  updateStep1: (data) =>
    set((state) => ({ step1: { ...state.step1, ...data } })),

  updateStep2: (data) =>
    set((state) => ({ step2: { ...state.step2, ...data } })),

  addRole: (role) =>
    set((state) => ({ roles: [...state.roles, role] })),

  removeRole: (index) =>
    set((state) => ({
      roles: state.roles.filter((_, i) => i !== index),
    })),

  updateRole: (index, data) =>
    set((state) => ({
      roles: state.roles.map((role, i) =>
        i === index ? { ...role, ...data } : role
      ),
    })),

  addChangeDimension: (dim) =>
    set((state) => ({
      changeDimensions: [...state.changeDimensions, dim],
    })),

  removeChangeDimension: (index) =>
    set((state) => ({
      changeDimensions: state.changeDimensions.filter((_, i) => i !== index),
    })),

  loadFromTemplate: (templateId, data) =>
    set({
      templateId,
      currentStep: 1,
      step1: {
        name: "",
        changeType: data.change_type,
        description: data.description_template,
      },
      step2: {
        strategicRationale: data.rationale_template,
        timelineStart: "",
        timelineEnd: "",
      },
      roles: data.suggested_roles.map((r) => ({
        title: r.title,
        department: r.department,
        level: r.level as OrgLevel,
        headcount: 1,
        current_tools: [],
        current_processes: "",
        metadata: {},
      })),
      changeDimensions: data.change_dimensions.map((d) => ({
        dimension_type: d.dimensionType as CreateChangeDimension["dimension_type"],
        current_state: d.currentState_template,
        future_state: d.futureState_template,
      })),
    }),

  resetWizard: () => set(initialState),
}));
