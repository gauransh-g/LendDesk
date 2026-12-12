import mongoose from 'mongoose';

const loanSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
    },
    itemName: {
      type: String,
      required: true,
      trim: true,
    },
    borrowerName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    borrowerContact: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'quantity must be an integer',
      },
    },
    dueDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    returnedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

loanSchema.index({ owner: 1, returnedAt: 1, dueDate: 1 });
loanSchema.index({ owner: 1, item: 1, returnedAt: 1 });
loanSchema.index({ owner: 1, createdAt: -1 });

export const Loan = mongoose.models.Loan || mongoose.model('Loan', loanSchema);
