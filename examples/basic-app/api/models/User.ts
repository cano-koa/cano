import bcrypt from 'bcryptjs';
import generator from 'generate-password';
import { MongooseModelClass } from 'mongoose-model-class';
import type { Document, HydratedDocument, Model, Schema } from 'mongoose';

// Declare globals
declare const UserError: new (code: string, message: string) => Error;
declare const EmailService: {
  sendNewPassword(params: { to: string; name: string; password: string }): Promise<void>;
};
declare const UtilService: {
  pickUserField<T>(user: T): T;
  getUserFields(): string[];
};

interface Device {
  ip: string;
  refreshToken: string;
  accessToken: string;
  status: boolean;
}

interface UserDocument extends Document {
  fullName: string;
  email: string;
  password: string;
  avatar?: string;
  roles: string[];
  status: boolean;
  devices: Device[];
  createdAt?: Date;
  updatedAt?: Date;
}

interface UserMethods {
  addRefreshToken(refreshToken: string): Promise<unknown>;
  changePassword(params: { currentPassword: string; newPassword: string }): Promise<UserDocument>;
  disable(): Promise<unknown>;
  isValidPassword(password: string): boolean;
  setDevice(params: { accessToken: string; ip: string; refreshToken: string }): Promise<unknown>;
  signOut(accessToken: string): Promise<unknown>;
}

interface UserModel extends Model<UserDocument, object, UserMethods> {
  deleteById(_id: string): Promise<unknown>;
  get(query: QueryParams): Promise<{ collection: UserDocument[]; pagination: Record<string, unknown> }>;
  getById(_id: string, query?: QueryParams): Promise<UserDocument>;
  generatePassword(email: string): Promise<UserDocument>;
  updateById(_id: string, data: Partial<UserDocument>): Promise<unknown>;
}

interface QueryParams {
  page?: number;
  limit?: number;
  orderBy?: string;
  fields?: string;
  populations?: string;
  isCriteriaPipeline?: boolean;
  all?: boolean;
  search?: string;
  fromDate?: string;
  toDate?: string;
  status?: string;
  hiddenFields?: string;
}

class User extends MongooseModelClass<UserDocument> {
  schema() {
    const DeviceSchema = {
      ip: { type: String, required: true, index: true },
      refreshToken: { type: String, required: true, index: true },
      accessToken: { type: String, required: true, index: true },
      status: { type: Boolean, default: true },
    };
    return {
      fullName: { type: String, required: true, index: true },
      email: { type: String, required: true, unique: true, index: true },
      password: { type: String, required: true },
      avatar: { type: String },
      roles: { type: [String], required: true },
      status: { type: Boolean, default: true },
      devices: { type: [DeviceSchema], default: [] },
    };
  }

  options() {
    return { timestamps: true };
  }

  async beforeSave(doc: HydratedDocument<UserDocument>) {
    if (doc.isModified('password')) {
      const salt = bcrypt.genSaltSync(10);
      doc.password = bcrypt.hashSync(doc.password, salt);
    }
  }

  addRefreshToken(this: HydratedDocument<UserDocument & UserMethods>, refreshToken: string) {
    const refreshTokens = [...(this as unknown as { refreshTokens: string[] }).refreshTokens, refreshToken];
    return this.model('User').findByIdAndUpdate(this.id, {
      $set: { refreshTokens },
    });
  }

  changePassword(
    this: HydratedDocument<UserDocument & UserMethods>,
    { currentPassword, newPassword }: { currentPassword: string; newPassword: string }
  ) {
    if (!this.isValidPassword(currentPassword)) {
      throw new UserError('CurrentPasswordNotMatch', 'The current password sent does not match');
    }
    this.password = newPassword;
    return this.save();
  }

  disable(this: HydratedDocument<UserDocument & UserMethods>) {
    return this.model('User').updateOne({ _id: this.id }, { status: false });
  }

  isValidPassword(this: HydratedDocument<UserDocument>, password: string) {
    return bcrypt.compareSync(password, this.password);
  }

  setDevice(
    this: HydratedDocument<UserDocument>,
    { accessToken, ip, refreshToken }: { accessToken: string; ip: string; refreshToken: string }
  ) {
    const devices = [...this.devices];
    devices.push({ accessToken, ip, refreshToken, status: true });
    return this.model('User').updateOne({ _id: this.id }, { $set: { devices } });
  }

  signOut(this: HydratedDocument<UserDocument>, accessToken: string) {
    const { _id, devices } = this;
    for (let i = 0; i < devices.length; i += 1) {
      if (devices[i].accessToken === accessToken) {
        devices[i].status = false;
        break;
      }
    }
    return this.model('User').updateOne({ _id }, { $set: { devices } });
  }

  static async deleteById(this: UserModel, _id: string) {
    await this.getById(_id);
    return this.deleteOne({ _id });
  }

  static async get(this: UserModel, query: QueryParams) {
    const criteria = buildCriteria(query);
    const params = buildParams(query);
    // Note: search-service-mongoose would need to be updated for v2
    // For now, using basic find
    const collection = await this.find(criteria)
      .limit(params.limit)
      .skip((params.page - 1) * params.limit)
      .sort(params.orderBy)
      .select(params.fields);
    const total = await this.countDocuments(criteria);
    return {
      collection,
      pagination: {
        'X-0-Total-Count': total,
        'X-Pagination-Limit': params.limit,
      },
    };
  }

  static async getById(this: UserModel, _id: string, query: QueryParams = {}) {
    const user = await this.findById(_id).select('-password');
    if (!user) {
      throw new UserError('UserNotFound', `User ID ${_id}, not found.`);
    }
    return UtilService.pickUserField(user.toJSON());
  }

  static async generatePassword(this: UserModel, email: string) {
    const user = await this.findOne({ email });
    if (!user) {
      throw new UserError('UserNotFound', 'User not found.');
    }
    const newPassword = generator.generate({ length: 10, numbers: true });
    await EmailService.sendNewPassword({
      to: email,
      name: user.fullName,
      password: newPassword,
    });
    user.password = newPassword;
    return user.save();
  }

  static async updateById(this: UserModel, _id: string, data: Partial<UserDocument>) {
    await this.getById(_id);
    return this.updateOne({ _id }, { $set: UtilService.pickUserField(data) });
  }

  config(schema: Schema) {
    schema.index({ '$**': 'text' });
  }
}

function buildParams(query: QueryParams) {
  const {
    page = 1,
    limit = 10,
    orderBy = '-_id',
    fields = null,
  } = query;
  let allowedFields: string;
  if (fields) {
    const fieldList = fields.split(',').filter((field: string) => field !== 'password');
    allowedFields = fieldList.join(' ');
  } else {
    allowedFields = UtilService.getUserFields().join(' ');
  }
  return { page, limit, orderBy, fields: allowedFields };
}

function buildCriteria({ search, fromDate, toDate, status }: QueryParams) {
  const criteria: Record<string, unknown> = {};
  const filterDate: Array<Record<string, unknown>> = [];
  if (status === 'true') {
    Object.assign(criteria, { status: true });
  }
  if (status === 'false') {
    Object.assign(criteria, { status: false });
  }
  if (search) {
    Object.assign(criteria, { $text: { $search: search } });
  }
  if (fromDate) {
    filterDate.push({
      createdAt: { $gte: new Date(fromDate) },
    });
  }
  if (toDate) {
    filterDate.push({
      createdAt: { $lte: new Date(toDate) },
    });
  }
  if (filterDate.length > 0) {
    Object.assign(criteria, { $and: filterDate });
  }
  return criteria;
}

export default User;
