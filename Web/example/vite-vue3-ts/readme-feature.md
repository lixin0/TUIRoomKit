---
id: design-classroom-audio-focus-2026-11-20
type: tech-design
domain: conference
status: draft
owner: xinlxinli
updated_at: 2026-11-20
tags: [tech-design, roomkit, education, audio, im-protocol]
related_docs: []
---

# 小班课专注模式（RoomKit 6.1.2）修改文档

## Context

客户使用 RoomKit 做 K12 语言小班课，老师和学生都在同一个会议房间（Standard 房间），学生进房后默认开麦，彼此都能听到。多路外放和麦克风叠加，导致大量杂音、回音投诉。

本次在 RoomKit **6.1.2** 上做修改验证：

- 基线提交：`release/uikit_6.4.0` 分支上的 `b67177cbf`（`TUIRoomKit-web-atomicx-vue` 版本 6.1.1 → 6.1.2）。
- 工作分支：`feat-roomkit-6.1.2-audio-focus`。
- 修改范围：仅 `conference/packages/TUIRoomKit-web-atomicx-vue/RoomKit`，不改 atomicx（`uikit-component-vue3`）、atomicxcore 和 Engine。

## Requirements

1. 默认模式：所有人互相能听到，行为与现在一致。
2. 老师（房主或管理员）开启**专注模式**后，学生端只播放老师和台上学生的声音。
3. 上台由老师控制：老师在成员列表把某个学生设为上台后，所有学生端都能听到他；下台后，专注模式下其他学生又听不到他。
4. 老师端始终能听到所有学生（便于齐读、抽查）。
5. 台上学生也遵循学生端规则：能听到老师和其他台上同学，听不到台下同学。

不在本次范围：

- 服务端强制隔离（学生端篡改无法防住）。
- 云端录制、AI 字幕的订阅范围调整。
- iOS、Android、Electron 等其他端的实现（需要按同一协议另行实现）。

## Options and Tradeoffs

### 播放控制方式

| 方案 | 说明 | 结论 |
| --- | --- | --- |
| A. 客户端本地停播 | 学生端调用 `muteRemoteAudioStream` 停播非白名单用户 | **采用**。无需后台，实时生效，改动只在 RoomKit |
| B. Webinar 嘉宾/观众角色 | 上台 = 设为嘉宾，台下 = 观众 | 不采用。观众不能推流，不满足"默认互相能说能听"；切换要重新推流，受嘉宾上限限制 |
| C. 服务端订阅权限 | TRTC 后台控制订阅白名单 | 不采用。需要客户后台介入，后续可作为增强 |

### 状态同步载体

| 载体 | 问题 | 结论 |
| --- | --- | --- |
| 房间自定义信息（`setRoomMetadataByAdmin`） | Room 场景目前不支持房间自定义信息 | 不可用 |
| 成员自定义信息（`participant.metaData`），`vue-next` 教育场景的做法 | 6.1.2 的 atomicx 只在 `onUserInfoChanged` 中更新 metaData，而只改 metaData 不会触发该事件（主线在 `e50f0271f6` 才修复）；需要实测引擎 4.2.1 是否发出内部列表事件 | 不采用 |
| **IM 群自定义消息**，`vue-next` 全体禁言（`useSilenceAll`）的做法 | 依赖房间聊天群；后进房的人要从历史消息里读状态 | **采用** |

`vue-next` 的全体禁言不走引擎的 `disableSendingMessageForAllUser`，而是在房间 IM 群里发自定义消息 `{ businessID: 'silence_all_event', event, data }`，以最后一条发送成功的消息作为当前状态。本方案沿用同一个消息信封和"最新一条为准"的规则。

6.1.2 已具备所需能力：

- `RoomChat` 已经通过 `useChatContext(roomId)` 绑定 `GROUP${roomId}` 会话，与 `vue-next` 是同一套 atomicxcore 聊天能力。
- `sendMessage` 支持 `{ type: 'customMessage', customData }`，以及 `onlineUserOnly` 选项。
- PC 和 H5 都使用 atomicx 的 `MessageList`，它有 `filter` 属性，可以把协议消息挡在聊天列表外。

## Chosen Design

### 消息协议

在房间 IM 群（`GROUP${roomId}`）发送自定义消息，`customData` 为 JSON 字符串：

```json
{
  "businessID": "classroom_audio_focus",
  "event": "state",
  "data": { "version": 1, "enabled": true, "stageUserIds": ["student_01", "student_02"] }
}
```

- 每条消息都携带**完整状态快照**，不发增量。接收方只需要找到最近一条有效消息，就能还原当前状态。
- `enabled`：专注模式开关。
- `stageUserIds`：台上学生的 userId 列表。关闭专注模式时保留名单，再次开启后直接生效。
- `version`：协议版本，当前为 `1`。遇到更高版本时按未知处理，忽略该消息。
- 其他端（iOS、Android、Electron）接入时必须使用同一个 `businessID` 和同一个结构。

### 两种发送场景

| 场景 | 发送方 | 选项 | 目的 |
| --- | --- | --- | --- |
| 老师修改状态（开关、上台、下台） | 执行操作的房主或管理员 | 普通消息（进入漫游历史） | 实时同步，并作为后进房者的历史依据 |
| 有远端用户进房，且当前状态不是默认值 | 房主；房主不在房间时，由 userId 排序最小的在线管理员发送 | `onlineUserOnly: true`，进房事件 1 秒内合并为一次 | 新进房的学生立刻拿到状态，不依赖历史消息深度；不污染漫游历史 |

### 状态推导

当前状态 = 消息列表中**从新到旧找到的第一条有效消息**的 `data`；找不到时为默认值 `{ enabled: false, stageUserIds: [] }`。

一条消息有效，需要同时满足：

1. 是自定义消息，`businessID` 为 `classroom_audio_focus`，`event` 为 `state`，能解析出合法的 `data`。
2. 消息状态为发送成功（`SendSuccess`）。正在发送或发送失败的消息不算数，与 `vue-next` 的 `latestProtocolEvent` 一致。
3. 发送者是老师：发送者 userId 等于 `currentRoom.roomOwner.userId`，或者发送者在成员列表中的角色是房主或管理员。这一条用来防止学生伪造消息关闭专注模式。

### 聊天会话的绑定与加载

- 进房后，hook 使用 `useChatContext(roomId)`（与 `RoomChat` 同一个 channel），调用 `setActiveConversation('GROUP' + roomId)`，再调用一次 `loadMessages()`。
- PC 端的聊天面板只有在打开时才会加载历史，所以 hook 必须自己加载，不能依赖聊天面板。
- 离开房间时不主动解绑会话：会话由 `ChatContextSync` 管理，hook 解绑会影响聊天未读数。

### 播放规则

本端判断某个远端用户 `userId` 是否停播：

1. 专注模式未开启：不停播。
2. 本端是房主或管理员：不停播（老师听所有人）。
3. 对方是房主或管理员：不停播。
4. 对方在 `stageUserIds` 中：不停播。
5. 其他情况：停播。

成员列表中查不到的用户按普通学生处理（停播）；等他出现在成员列表、角色确定后再重新计算。

### 触发时机

| 时机 | 处理 |
| --- | --- |
| 进入房间（`currentRoom.roomId` 由空变为有值） | 绑定聊天会话并加载历史 → 推导状态 → 计算 |
| 消息列表变化 | 重新推导状态；状态变化时全量重算，学生端提示 |
| 成员列表变化（进出房、角色变化） | 全量重算；老师端判断是否需要补发状态 |
| 本端角色变化（比如学生被设为管理员） | 全量重算 |
| `onUserAudioStateChanged` 且 `hasAudio = true` | 若该用户应停播，再调用一次停播（防止重新推流后播放状态被重置） |
| 离开房间 / 视图卸载 | 取消引擎事件监听，清空状态和本地停播记录 |

重算采用差量更新：本端维护一份"已停播用户"集合，只对状态需要变化的用户调用 `muteRemoteAudioStream`。离开房间的用户从集合中移除，重新进房时会再次停播。

### 界面与提示

老师端（房主、管理员，非 Webinar 房间）：

- PC 底部工具栏新增"专注模式"按钮（`AudioFocusWidget`），点击切换开关，开启时按钮高亮。
- 成员列表的操作中新增"上台 / 下台"，作为第一个操作（直接显示在列表项上，不用展开"更多"）。PC 和 H5 共用 `useParticipantAction`，一处修改两端生效。
- 成员列表中，台上学生的名字后显示"台上"标签（PC 和 H5）。
- 消息发送成功才算操作成功：成功后提示，失败提示"操作失败"，本地状态不变。

学生端（PC 和 H5）：

- 推导出的状态变化时提示：开启专注模式、关闭专注模式、自己上台、自己下台。
- 进房后第一次推导出非默认状态时，同样会提示一次（比如"老师已开启专注模式"），让后进房的学生知道当前处于专注模式。

聊天界面：

- PC `RoomChat/index.vue` 和 H5 `RoomChatH5/RoomChat.vue` 的 `MessageList` 传入 `filter`，过滤掉 `classroom_audio_focus` 协议消息；`filter` 会替换组件默认的过滤逻辑，因此同时要保留"不显示已删除消息"。
- PC 和 H5 的 `ChatContextSync.vue` 统计未读数时跳过这类消息。

## Implementation Plan

所有路径相对 `conference/packages/TUIRoomKit-web-atomicx-vue/RoomKit/`。

### 1. 新增 `utils/audioFocusProtocol.ts`：协议层

只负责消息信封，不涉及业务：

- `AUDIO_FOCUS_BUSINESS_ID = 'classroom_audio_focus'`
- `AudioFocusInfo` 类型和 `createDefaultAudioFocusInfo()`
- `buildAudioFocusCustomData(info)`：生成 `customData` 字符串。
- `parseAudioFocusMessage(message)`：解析出 `AudioFocusInfo`，不是本协议或格式不合法时返回 `undefined`。
- `isAudioFocusMessage(message)`：给聊天列表过滤和未读计数使用。

```ts
export function parseAudioFocusMessage(message: MessageInfo): AudioFocusInfo | undefined {
  if (message.messageType !== MessageType.Custom) {
    return undefined;
  }
  try {
    // customData is typed as any: it may arrive as a JSON string or an already parsed object
    const raw = message.messagePayload?.customData;
    const envelope = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (envelope?.businessID !== AUDIO_FOCUS_BUSINESS_ID || envelope.event !== 'state') {
      return undefined;
    }
    const { version, enabled, stageUserIds } = envelope.data ?? {};
    if (version !== AUDIO_FOCUS_PROTOCOL_VERSION || typeof enabled !== 'boolean' || !Array.isArray(stageUserIds)) {
      return undefined;
    }
    return { enabled, stageUserIds: stageUserIds.filter((id: unknown) => typeof id === 'string') };
  } catch {
    return undefined;
  }
}
```

### 2. 新增 `hooks/useClassroomAudioFocus.ts`：业务层

模块级共享状态（按钮、成员操作、主视图共用同一份）：

- `audioFocusInfo`：`ref<AudioFocusInfo>`，从消息列表推导得到。
- `mutedUserIds`：`Set<string>`，本端当前已停播的远端用户。

导出两个函数：

- `useAudioFocusState()`：给按钮和成员操作使用。
  - `isAudioFocusEnabled`、`stageUserIds`（computed）
  - `isOnStage(userId)`
  - `setAudioFocusEnabled(enabled)`、`inviteToStage(userId)`、`removeFromStage(userId)`：基于当前状态生成新快照，通过 `sendMessage` 发到房间群；发送成功后，状态由消息列表推导更新。
- `useClassroomAudioFocus()`：在主视图挂载一次。负责绑定聊天会话、推导状态、计算并调用 `muteRemoteAudioStream`、学生端提示、老师端补发。

核心逻辑：

```ts
function isTeacherMessage(message: MessageInfo): boolean {
  const senderId = message.from?.userID;
  if (!senderId) {
    return false;
  }
  if (senderId === currentRoom.value?.roomOwner?.userId) {
    return true;
  }
  const sender = participantList.value.find(item => item.userId === senderId);
  return isTeacherRole(sender?.role);
}

const derivedAudioFocusInfo = computed(() => {
  const list = messageList.value ?? [];
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const message = list[index];
    if (message.status !== MessageStatus.SendSuccess || !isTeacherMessage(message)) {
      continue;
    }
    const info = parseAudioFocusMessage(message);
    if (info) {
      return info;
    }
  }
  return createDefaultAudioFocusInfo();
});

function sendAudioFocusInfo(info: AudioFocusInfo, option?: { onlineUserOnly?: boolean }) {
  return sendMessage(
    { type: 'customMessage', customData: buildAudioFocusCustomData(info), description: '' },
    option,
  );
}

function shouldMuteRemoteUser(userId: string): boolean {
  const { enabled, stageUserIds } = audioFocusInfo.value;
  if (!enabled || isLocalTeacher.value || userId === localParticipant.value?.userId) {
    return false;
  }
  const participant = participantList.value.find(item => item.userId === userId);
  if (participant && isTeacherRole(participant.role)) {
    return false;
  }
  return !stageUserIds.includes(userId);
}
```

老师端补发：

- 只有"补发责任人"执行：本端是房主；或者房主不在成员列表中、本端是 userId 排序最小的管理员。
- 监听成员列表里新出现的远端用户；当前状态不是默认值时，1 秒内合并，只发一次 `onlineUserOnly` 消息。

### 3. 新增专注模式按钮

- `components/AudioFocusButton/index.vue`：使用 `components/base/IconButton.vue`，图标 `IconOnStage`，文案"专注模式"；开启时加 `is-active` class 高亮；点击调用 `setAudioFocusEnabled(!enabled)`，请求进行中忽略重复点击；成功后提示"已开启 / 已关闭专注模式"，失败提示"操作失败"。
- `components/AudioFocusButton/AudioFocusRegistrar.vue`：参照 `RaiseHandsRegistrar.vue`，注册 `id: BuiltinWidget.AudioFocusWidget`，`zone: { pc: 'bottom-center' }`，`order: 4`（成员按钮旁边）。
- `components/index.ts`：导出 `AudioFocusButton`、`AudioFocusRegistrar`。
- `adapter/type.ts`：`BuiltinWidget` 枚举新增 `AudioFocusWidget = 'AudioFocusWidget'`，客户可以通过 `setWidgetVisible` 隐藏。

### 4. 成员列表上台 / 下台

- 新增 `components/RoomParticipantList/useParticpantAction/useStageAction.ts`：
  - 目标在台上：`key: 'removeFromStage'`，图标 `IconOffStage`，文案"下台"，调用 `removeFromStage`。
  - 目标在台下：`key: 'inviteToStage'`，图标 `IconOnStage`，文案"上台"，调用 `inviteToStage`。
  - 成功提示"已将 xx 请上台 / 已将 xx 请下台"，失败提示"上台失败 / 下台失败"。
- `components/RoomParticipantList/useParticpantAction/index.ts` 的 `useParticipantAction`：在列表最前面加入上台操作，显示条件为"非 Webinar 房间、本端是房主或管理员、目标是普通用户、目标不是自己"。上台状态在 `controlList` 的 computed 里读取，状态变化时操作文案自动切换。
- `components/RoomParticipantList/ParticipantItem.vue`、`ParticipantItemH5.vue`：台上学生名字后显示"台上"标签（class `stage-tag`）。

### 5. 聊天界面隐藏协议消息

- `components/RoomChat/index.vue`、`components/RoomChatH5/RoomChat.vue`：

```vue
<MessageList :filter="isVisibleChatMessage" ... />
```

```ts
const isVisibleChatMessage = (message: MessageInfo) => (
  message.status !== MessageStatus.Deleted && !isAudioFocusMessage(message)
);
```

- `components/RoomChat/ChatContextSync.vue`、`components/RoomChatH5/ChatContextSync.vue`：`onReceiveNewMessage` 中，`isAudioFocusMessage(event.message)` 为真时直接返回，不计未读。

### 6. 主视图挂载

- `views/ConferenceMainView/index.vue`：
  - 调用 `useClassroomAudioFocus()`。
  - 在 `bottom-center` 中加入 `<AudioFocusRegistrar v-if="conference.getWidgetVisible(BuiltinWidget.AudioFocusWidget) && notWebinar && (isOwner || isAdmin)" />`。
- `views/ConferenceMainViewH5/index.vue`：调用 `useClassroomAudioFocus()`。本次不加 H5 端的老师按钮（老师用 PC 上课）；H5 学生端完整生效。

### 7. i18n

`i18n/zh-CN/index.ts`、`i18n/en-US/index.ts`：

| key | 中文 | English |
| --- | --- | --- |
| `AudioFocus.Title` | 专注模式 | Focus Mode |
| `AudioFocus.Enabled` | 已开启专注模式，学生只能听到老师和台上同学 | Focus mode is on. Students only hear teachers and on-stage students |
| `AudioFocus.Disabled` | 已关闭专注模式 | Focus mode is off |
| `AudioFocus.EnabledByTeacher` | 老师已开启专注模式，你只能听到老师和台上同学 | The teacher turned on focus mode. You can only hear teachers and on-stage students |
| `AudioFocus.DisabledByTeacher` | 老师已关闭专注模式，大家可以互相听到 | The teacher turned off focus mode. Everyone can hear each other |
| `AudioFocus.InvitedToStage` | 你已上台，全班同学都能听到你 | You are on stage. Everyone can hear you |
| `AudioFocus.RemovedFromStage` | 你已下台 | You are off stage |
| `AudioFocus.Failed` | 操作失败 | Operation failed |

`components/RoomParticipantList/i18n/zh-CN/index.ts`、`en-US/index.ts`：

| key | 中文 | English |
| --- | --- | --- |
| `ParticipantList.InviteToStage` | 上台 | Invite to stage |
| `ParticipantList.RemoveFromStage` | 下台 | Remove from stage |
| `ParticipantList.OnStage` | 台上 | On stage |
| `ParticipantList.InviteToStageSuccess` | 已将{{ name }}请上台 | {{ name }} is on stage |
| `ParticipantList.RemoveFromStageSuccess` | 已将{{ name }}请下台 | {{ name }} is off stage |
| `ParticipantList.InviteToStageFailed` | 上台失败 | Failed to invite to stage |
| `ParticipantList.RemoveFromStageFailed` | 下台失败 | Failed to remove from stage |

### 文件清单

新增：

- `utils/audioFocusProtocol.ts`
- `hooks/useClassroomAudioFocus.ts`
- `components/AudioFocusButton/index.vue`
- `components/AudioFocusButton/AudioFocusRegistrar.vue`
- `components/RoomParticipantList/useParticpantAction/useStageAction.ts`

修改：

- `adapter/type.ts`
- `components/index.ts`
- `components/RoomParticipantList/useParticpantAction/index.ts`
- `components/RoomParticipantList/ParticipantItem.vue`
- `components/RoomParticipantList/ParticipantItemH5.vue`
- `components/RoomParticipantList/i18n/zh-CN/index.ts`、`en-US/index.ts`
- `components/RoomChat/index.vue`
- `components/RoomChat/ChatContextSync.vue`
- `components/RoomChatH5/RoomChat.vue`
- `components/RoomChatH5/ChatContextSync.vue`
- `i18n/zh-CN/index.ts`、`i18n/en-US/index.ts`
- `views/ConferenceMainView/index.vue`
- `views/ConferenceMainViewH5/index.vue`

## Test Plan

准备：`conference/demos/web-vite-conference-vue3`，老师（房主）用 PC，学生 A、B、C 分别用 PC、PC、H5，同一房间，所有人开麦。建议每个端戴耳机，避免物理回声干扰判断。

| # | 场景 | 预期 |
| --- | --- | --- |
| 1 | 默认进房 | 所有人互相能听到；学生端无提示；聊天列表没有协议消息 |
| 2 | 老师开启专注模式 | 老师按钮高亮并提示；A、B、C 收到开启提示；A、B、C 互相听不到，都能听到老师；老师能听到 A、B、C |
| 3 | 老师把 A 上台 | A 收到上台提示；B、C 能听到 A；A 仍听不到 B、C；成员列表 A 显示"台上"，操作变为"下台" |
| 4 | 再把 B 上台 | A、B 互相能听到；C 能听到 A、B；A、B 听不到 C |
| 5 | 老师把 A 下台 | A 收到下台提示；B、C 听不到 A |
| 6 | 老师关闭专注模式 | 学生收到关闭提示；所有人互相能听到 |
| 7 | 专注模式开启时 D 新进房 | D 收到开启提示；D 只听到老师和台上学生；其他学生听不到 D |
| 8 | 专注模式开启后，聊天区连续发 50 条以上消息，再让 E 进房 | E 依然拿到正确状态（老师端补发生效） |
| 9 | 老师不在房间时，学生刷新重进 | 从漫游历史恢复状态（历史第一页内有状态消息时） |
| 10 | 专注模式下 C 关麦再开麦 | 其他学生仍然听不到 C（`onUserAudioStateChanged` 补停播生效） |
| 11 | 专注模式下把 C 设为管理员 | 所有学生能听到 C；C 能听到所有人 |
| 12 | 学生通过控制台伪造一条 `classroom_audio_focus` 消息关闭专注模式 | 其他学生端不受影响（发送者校验生效） |
| 13 | PC 和 H5 聊天面板、未读数 | 协议消息不显示，不增加未读数 |
| 14 | Webinar 房间 | 不显示专注模式按钮和上台操作 |

需要实测确认：

- 进房后 hook 调用 `loadMessages()`，是否与 PC 聊天面板打开时 `MessageList` 的加载互相干扰（重复消息、滚动位置）。
- `onlineUserOnly` 消息在接收方的 `messageList` 中能正常出现，并且状态为 `SendSuccess`。
- 对尚未推音频的远端用户提前调用 `muteRemoteAudioStream` 是否生效（场景 7、10 覆盖）。

## Rollback Plan

- 功能完全由新增代码驱动，不修改已有接口和数据。回滚时撤销本分支提交即可。
- 临时关闭：客户侧调用 `setWidgetVisible({ AudioFocusWidget: false })` 隐藏按钮；只要老师不开启专注模式，播放行为与原版一致。
- 若群里最后一条状态消息是开启状态，老师进房后点击按钮关闭即可，会发出一条新的关闭状态消息。

## Known Limitations

- 客户端控制：台下学生的音频仍在推流，只是学生端不播放，不防客户端篡改。
- 依赖房间聊天群：房间必须有 IM 群（RoomKit 会议房间默认就有）。客户隐藏聊天按钮不影响本功能。
- 历史深度：老师不在房间、且最近一条状态消息不在历史第一页时，后进房的学生拿不到状态，按默认模式（互相能听到）处理，直到老师回来或再次操作。
- 每次操作会占用一条 IM 群消息，计入 IM 消息量。补发消息使用 `onlineUserOnly`，不进入漫游历史。
- 并发写入：两位老师几乎同时操作时，以群里最后一条消息为准。
- 云端录制和 AI 字幕仍包含所有人的声音。
- 多端一致性：其他端未实现同一协议前，那些端的学生不受专注模式控制，那些端的聊天列表也会显示协议消息。
- `AudioFocusWidget` 默认对所有房主和管理员可见（与其他内置按钮一致）。如果这个版本要给非教育客户使用，需要改为默认隐藏、由客户显式开启。
