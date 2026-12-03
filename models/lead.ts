import mongoose, {
  Schema,
  type HydratedDocument,
  type Model,
  type Types,
} from "mongoose";

export type InquiryType = "land-share" | "flat-share" | "general" | "site-visit";
export type LeadStatus = "new" | "contacted" | "closed";
export type LeadSource = "contact" | "home" | "popup" | "project";

export interface Lead {
  name: string;
  phone: string;
  email?: string;
  project?: Types.ObjectId;
  inquiryType: InquiryType;
  message: string;
  status: LeadStatus;
  notes: string;
  /** false = visitor typed into the form but left without submitting. */
  submitted: boolean;
  /** Which website form the lead came from (when known). */
  source?: LeadSource;
  /** Browser-generated ID that links a not-submitted draft to its later submission. */
  draftId?: string;
  /** When the "not submitted" email was sent, so it is only sent once. */
  draftNotifiedAt?: Date;
}

// Not-submitted drafts may be missing fields the visitor had not typed yet.
function requiredWhenSubmitted(this: { submitted?: boolean }) {
  return this.submitted !== false;
}

const leadSchema = new Schema<Lead>(
  {
    name: { type: String, required: requiredWhenSubmitted, trim: true },
    phone: { type: String, required: requiredWhenSubmitted, trim: true },
    email: { type: String, lowercase: true, trim: true },
    project: { type: Schema.Types.ObjectId, ref: "Project" },
    inquiryType: {
      type: String,
      enum: ["land-share", "flat-share", "general", "site-visit"],
      required: true,
    },
    message: { type: String, required: requiredWhenSubmitted, trim: true },
    status: {
      type: String,
      enum: ["new", "contacted", "closed"],
      default: "new",
      index: true,
    },
    notes: { type: String, default: "" },
    submitted: { type: Boolean, default: true, index: true },
    source: { type: String, enum: ["contact", "home", "popup", "project"] },
    draftId: { type: String, unique: true, sparse: true },
    draftNotifiedAt: { type: Date },
  },
  { timestamps: true },
);

export type LeadDocument = HydratedDocument<Lead> & {
  createdAt: Date;
  updatedAt: Date;
};

export const LeadModel =
  (mongoose.models.Lead as Model<Lead> | undefined) ??
  mongoose.model<Lead>("Lead", leadSchema);
