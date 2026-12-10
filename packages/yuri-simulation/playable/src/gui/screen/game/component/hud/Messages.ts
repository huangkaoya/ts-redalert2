import { jsx } from '../../../../jsx/jsx';
import { UiObject } from '../../../../UiObject';
import { UiComponent } from '../../../../jsx/UiComponent';
import { HtmlContainer } from '../../../../HtmlContainer';
import { SpriteUtils } from '../../../../../engine/gfx/SpriteUtils';
import { CanvasUtils } from '../../../../../engine/gfx/CanvasUtils';
import { HtmlViewComponent } from '../../../../jsx/HtmlView';
import { HudChat } from './HudChat';
import { ChatRecipientType } from '../../../../../network/chat/ChatMessage';
import { RECIPIENT_ALL } from '../../../../../network/gservConfig';
import type { CanvasSpriteGeometry, CanvasSpriteMaterial, CanvasSpriteMesh, CanvasSpriteTexture } from '../../../../../engine/renderable/CanvasSpriteTypes';
import type { ChatRecipient } from '../../../../../network/chat/ChatMessage';
import type { HudMessage, MessageListState } from './viewmodel/MessageList';
import type { ChatInputSubmission } from '../../../../component/ChatInput';

interface DisplayMessageList extends MessageListState {
  prune(): void;
  getAll(): HudMessage[];
}

interface DisplayChatHistory {
  lastComposeTarget: { value: ChatRecipient };
}

interface MessagesProps {
  x?: number;
  y?: number;
  width: number;
  height: number;
  zIndex?: number;
  strings: StringLookup;
  messages: DisplayMessageList;
  chatHistory: DisplayChatHistory;
  onMessageSubmit(message: ChatInputSubmission): void;
  onMessageCancel(): void;
  onMessageTick?(): void;
}

interface MessageInputContainer {
  setVisible(visible: boolean): void;
}

interface MessageInputComponent {
  refresh(): void;
}

interface MessagesThreeRuntime {
  Texture: new (canvas: HTMLCanvasElement) => CanvasSpriteTexture;
  MeshBasicMaterial: new (parameters: { map: CanvasSpriteTexture; side: unknown; transparent: boolean }) => CanvasSpriteMaterial;
  Mesh: new (geometry: CanvasSpriteGeometry, material: CanvasSpriteMaterial) => CanvasSpriteMesh;
  NearestFilter: unknown;
  DoubleSide: unknown;
}

const ThreeRuntime = THREE as MessagesThreeRuntime;

export class Messages extends UiComponent<MessagesProps, UiObject> {
  private ctx!: CanvasRenderingContext2D;
  private texture!: CanvasSpriteTexture;
  private mesh!: CanvasSpriteMesh;
  private inputContainer: MessageInputContainer | undefined;
  private inputComponent: MessageInputComponent | undefined;
  private lastUpdate: number | undefined;
  private lastComposing: boolean | undefined;
  private lastMessageTime: number | undefined;
  private lastMessageCount: number | undefined;

  createUiObject(): UiObject {
    const object = new UiObject(new THREE.Object3D(), new HtmlContainer());
    object.setPosition(this.props.x || 0, this.props.y || 0);
    const canvas = document.createElement('canvas');
    canvas.width = this.props.width;
    canvas.height = this.props.height;
    this.ctx = canvas.getContext('2d', { alpha: true }) as CanvasRenderingContext2D;
    this.texture = this.createTexture(canvas);
    this.mesh = this.createMesh(this.props.width, this.props.height);
    return object;
  }

  private createTexture(canvas: HTMLCanvasElement): CanvasSpriteTexture {
    const texture = new ThreeRuntime.Texture(canvas);
    texture.needsUpdate = true;
    texture.flipY = false;
    texture.minFilter = ThreeRuntime.NearestFilter;
    texture.magFilter = ThreeRuntime.NearestFilter;
    return texture;
  }

  private createMesh(width: number, height: number): CanvasSpriteMesh {
    const spriteGeometry = SpriteUtils.createRectGeometry(width, height);
    SpriteUtils.addRectUvs(spriteGeometry, { x: 0, y: 0, width, height }, { width, height });
    const geometry = spriteGeometry as CanvasSpriteGeometry;
    geometry.translate(width / 2, height / 2, 0);
    const material = new ThreeRuntime.MeshBasicMaterial({ map: this.texture, side: ThreeRuntime.DoubleSide, transparent: true });
    const mesh = new ThreeRuntime.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  defineChildren() {
    return jsx(
      'fragment',
      null,
      jsx(
        'container',
        {
          hidden: true,
          ref: (container: unknown) => { this.inputContainer = container as MessageInputContainer; },
        },
        jsx(HtmlViewComponent, {
          component: HudChat,
          props: {
            strings: this.props.strings,
            messageList: this.props.messages,
            chatHistory: this.props.chatHistory,
            onSubmit: this.props.onMessageSubmit,
            onCancel: this.props.onMessageCancel,
          },
          innerRef: (component: unknown) => { this.inputComponent = component as MessageInputComponent; },
        }),
      ),
      jsx('mesh', { zIndex: this.props.zIndex }, this.mesh),
    );
  }

  onFrame(time: number): void {
    if (!this.lastUpdate || time - this.lastUpdate >= 1000 / 30) {
      this.lastUpdate = time;
      this.props.messages.prune();
      const messages = this.props.messages.getAll();
      const now = Date.now();
      const lastMessageTime = messages[messages.length - 1]?.time;
      const messageCount = messages.length;
      const isComposing = this.props.messages.isComposing;
      if (
        this.lastComposing !== isComposing ||
        this.lastMessageTime !== lastMessageTime ||
        this.lastMessageCount !== messageCount ||
        (lastMessageTime && now - lastMessageTime <= 2000)
      ) {
        this.lastMessageTime = lastMessageTime;
        this.lastMessageCount = messageCount;
        this.lastComposing = isComposing;
        this.drawMessages(isComposing, messages, now);
        this.inputContainer!.setVisible(isComposing);
        this.inputComponent!.refresh();
      }
    }
  }

  private drawMessages(isComposing: boolean, messages: HudMessage[], now: number): void {
    this.ctx.clearRect(0, 0, this.props.width, this.props.height);
    const charactersPerLine = Math.max(1, Math.floor((110 * this.props.width) / 600));
    let needsAnotherFrame = false;
    let offset = 0;
    if (isComposing) {
      offset = 20;
      const target = this.props.chatHistory.lastComposeTarget.value;
      if (!(target.type === ChatRecipientType.Channel && target.name === RECIPIENT_ALL)) {
        messages = [{
          color: 'gray',
          text: this.props.strings.get('TS:ChatCycleHint', 'Tab'),
          animate: false,
          time: Date.now(),
        }, ...messages];
      }
    }
    for (const message of messages) {
      const animationDuration = Math.min(1000, 10 * message.text.length);
      const progress = message.animate ? Math.min(1, (now - message.time) / animationDuration) : 1;
      let remainingCharacters = Math.round(progress * message.text.length);
      if (progress < 1) needsAnotherFrame = true;
      for (let line of this.wrapText(message.text, charactersPerLine)) {
        if (line.length > remainingCharacters) {
          line = line.slice(0, remainingCharacters);
          remainingCharacters = 0;
        } else {
          remainingCharacters -= line.length;
        }
        offset += this.drawLine(line, message.color, offset);
      }
    }
    this.texture.needsUpdate = true;
    if (needsAnotherFrame) this.props.onMessageTick?.();
  }

  private drawLine(text: string, color: string, offset: number): number {
    return CanvasUtils.drawText(this.ctx, text, 0, offset, {
      color,
      fontFamily: "'Fira Sans Condensed', Arial, sans-serif",
      fontSize: 13,
      fontWeight: '500',
      paddingTop: 5,
      height: 20,
      backgroundColor: 'rgba(0, 0, 0, .75)',
      paddingLeft: 4,
      paddingRight: 4,
    }).height;
  }

  private wrapText(text: string, maxLength: number): string[] {
    const wrapped: string[] = [];
    while (text.length > maxLength) {
      let breakAt = text.slice(0, maxLength).search(/\s[^\s]*$/);
      if (breakAt === -1 || breakAt === 0) breakAt = Math.min(text.length, maxLength);
      wrapped.push(text.substr(0, breakAt));
      text = text.slice(breakAt);
    }
    if (text.length) wrapped.push(text);
    return wrapped;
  }

  onDispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
