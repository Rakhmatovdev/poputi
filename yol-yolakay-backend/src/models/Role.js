'use strict';

const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Role name is required'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    permissions: {
      type: [String],
      default: [],
      validate: {
        validator: function (v) {
          return Array.isArray(v);
        },
        message: 'Permissions must be an array',
      },
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);


// Static method to seed default roles
roleSchema.statics.seedDefaultRoles = async function () {
  const defaultRoles = [
    {
      name: 'user',
      permissions: ['ride:create', 'ride:read', 'ride:cancel', 'offer:read', 'offer:accept', 'offer:reject', 'notification:read', 'profile:read', 'profile:update'],
      description: 'Regular passenger user',
    },
    {
      name: 'driver',
      permissions: ['ride:read', 'offer:create', 'offer:read', 'notification:read', 'profile:read', 'profile:update', 'driver:online', 'location:update'],
      description: 'Taxi driver',
    },
    {
      name: 'moderator',
      permissions: ['user:read', 'driver:read', 'ride:read', 'notification:send'],
      description: 'Platform moderator',
    },
    {
      name: 'admin',
      permissions: ['*'],
      description: 'Platform administrator with full access',
    },
  ];

  for (const role of defaultRoles) {
    await this.findOneAndUpdate({ name: role.name }, role, { upsert: true, new: true });
  }
};

const Role = mongoose.model('Role', roleSchema);

module.exports = Role;

