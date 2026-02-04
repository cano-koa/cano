export default {
  unauthorized: {
    description: 'Invalid apikey.',
    status: 401,
  },
  insufficientPrivileges: {
    description: 'Does not have the necessary privileges to perform this operation.',
    status: 403,
  },
  InvalidAccessToken: {
    description: 'Invalid token.',
    status: 401,
  },
};
