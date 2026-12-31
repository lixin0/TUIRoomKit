import {
  commonJoinFields, creationFields, createFieldValidator, createParameterValidator,
  createUIConfigFields, interceptorFields, isFunction, isObject, isPositiveNumber, nonEmptyString, objectOf, optional,
  optionalBoolean, optionalString, roomID, validateCoursewareList,
} from '../roomkitManager/validation';

const legacyCredentials = objectOf({
  sdkAppId: createFieldValidator('PositiveInteger', value => Number.isSafeInteger(value) && isPositiveNumber(value), 'number'),
  userId: nonEmptyString,
  userSig: nonEmptyString,
  userName: optionalString,
  avatarUrl: optionalString,
});

const joinFields = {
  roomId: roomID,
  ...commonJoinFields,
  mediaPreference: optional(objectOf({
    preferMicrophoneOn: optionalBoolean,
    preferCameraOn: optionalBoolean,
  })),
};

const eventListener = {
  event: createFieldValidator('Event', value => value === 'exited', 'string'),
  handler: createFieldValidator('Handler', isFunction, 'function'),
};

const objectField = createFieldValidator('Object', isObject, 'object');
const themeStyle = createFieldValidator('ThemeStyle', value => value === 'light' || value === 'dark', 'string');
const uiConfig = objectOf({
  ...createUIConfigFields(themeStyle),
  icons: optional(objectField),
  contactList: optional(createFieldValidator('ContactProvider', isFunction, 'function')),
});

export const validateParameters = createParameterValidator('RoomKit', {
  getInstance: { credentials: legacyCredentials },
  destroyInstance: {},
  createAndJoin: { options: objectOf({ ...joinFields, ...creationFields }) },
  join: { options: objectOf(joinFields) },
  leave: {},
  end: {},
  on: eventListener,
  off: eventListener,
  onWill: interceptorFields,
  setUIConfig: { options: uiConfig },
  setCoursewareList: { coursewareList: validateCoursewareList },
});
