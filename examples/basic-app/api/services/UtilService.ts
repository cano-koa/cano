const UserFields = [
  '_id',
  'fullName',
  'email',
  'avatar',
  'roles',
  'status',
];

class UtilService {
  getUserFields(): string[] {
    return UserFields;
  }

  pickUserField<T extends Record<string, unknown>>(user: T): Partial<T> {
    const result: Partial<T> = {};
    for (const field of UserFields) {
      if (field in user) {
        result[field as keyof T] = user[field as keyof T];
      }
    }
    return result;
  }
}

export default UtilService;
