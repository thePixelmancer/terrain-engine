import { Player, world } from "@minecraft/server";
import {
  CustomForm,
  DataDrivenScreenClosedReason,
  ObservableBoolean,
  ObservableNumber,
  ObservableString,
} from "@minecraft/server-ui";

/* --------------------------------- TYPES --------------------------------- */

// Derived from the API itself so they always match the installed @minecraft/server-ui version.
// `visible` is removed from every options type because the page controls visibility.
type WithoutVisible<T> = Omit<NonNullable<T>, "visible">;

type FormText = ConstructorParameters<typeof CustomForm>[1]; // string | UIRawMessage | observable versions
type ButtonOptions = WithoutVisible<Parameters<CustomForm["button"]>[2]>;
type ImageDetails = NonNullable<NonNullable<Parameters<CustomForm["button"]>[2]>["imageDetails"]>;
type ImagePack = ImageDetails["imagePackId"]; // the pack identifier the API expects (string | ObservableString)

/** Like the API's image details, but the pack can be left out to use the menu's `defaultPack`. */
type MenuImage = Omit<ImageDetails, "imagePackId"> & { imagePackId?: ImagePack };
type TextOptions = WithoutVisible<Parameters<CustomForm["label"]>[1]>;
type DividerOptions = WithoutVisible<Parameters<CustomForm["divider"]>[0]>;
type SpacerOptions = WithoutVisible<Parameters<CustomForm["spacer"]>[0]>;
type ImageOptions = WithoutVisible<Parameters<CustomForm["image"]>[2]>;
type ToggleOptions = WithoutVisible<Parameters<CustomForm["toggle"]>[2]>;
type SliderOptions = WithoutVisible<Parameters<CustomForm["slider"]>[4]>;
type DropdownOptions = WithoutVisible<Parameters<CustomForm["dropdown"]>[3]>;
type DropdownItems = Parameters<CustomForm["dropdown"]>[2];
type TextFieldOptions = WithoutVisible<Parameters<CustomForm["textField"]>[2]>;

interface ConditionalItem {
  /** Evaluated once when the menu opens. The element is left out when it returns false. */
  condition?: (player: Player) => boolean;
}

interface LabelItem extends ConditionalItem {
  type: "label";
  text: FormText;
  options?: TextOptions;
}

interface HeaderItem extends ConditionalItem {
  type: "header";
  text: FormText;
  options?: TextOptions;
}

interface DividerItem extends ConditionalItem {
  type: "divider";
  options?: DividerOptions;
}

interface SpacerItem extends ConditionalItem {
  type: "spacer";
  options?: SpacerOptions;
}

interface ImageItem extends ConditionalItem {
  type: "image";
  src: ObservableString | string;
  /** Defaults to the menu's `defaultPack`. */
  pack?: ImagePack;
  options?: ImageOptions;
}

interface ButtonItem<PageId extends string> extends ConditionalItem {
  type: "button";
  /** Defaults to the title of the page it links to, otherwise the link id. */
  label?: FormText;
  /** Page id, "exit" (close the menu) or "back" (previous page). Defaults to staying on this page. */
  link?: PageId | "exit" | "back";
  /** Defaults to the image of the page it links to. The pack defaults to the menu's `defaultPack`. */
  image?: MenuImage;
  /** Defaults to the condition of the page it links to. */
  condition?: (player: Player) => boolean;
  /** Runs first when the button is clicked, before the link is followed. */
  onClick?: (player: Player) => void;
  options?: ButtonOptions;
}

// Value fields take a plain value or an observable, never a function.
// To set something up before returning the observable, wrap it in an IIFE:
//   toggled: (() => { const t = new ObservableBoolean(false, { clientWritable: true }); t.subscribe(...); return t; })()

interface ToggleItem extends ConditionalItem {
  type: "toggle";
  label: FormText;
  /** The observable needs `clientWritable: true` for player input to change it. */
  toggled: ObservableBoolean;
  options?: ToggleOptions;
}

interface SliderItem extends ConditionalItem {
  type: "slider";
  label: FormText;
  value: ObservableNumber;
  min: number | ObservableNumber;
  max: number | ObservableNumber;
  options?: SliderOptions;
}

interface DropdownItem extends ConditionalItem {
  type: "dropdown";
  label: FormText;
  value: ObservableNumber;
  items: DropdownItems;
  options?: DropdownOptions;
}

interface TextFieldItem extends ConditionalItem {
  type: "textField";
  label: FormText;
  text: ObservableString;
  options?: TextFieldOptions;
}

/**
 * Plain strings are shorthand:
 *  - "# Text" → header
 *  - "---"    → divider
 *  - "~"      → spacer
 *  - "[Label](link)" → button, the link is a page id, "exit" or "back". An empty label, "[](page)",
 *    uses the linked page's title
 *  - anything else → label
 * Strings can't have a condition, use the object form ({ type: "label", text, condition }) for that,
 * which is also how to show text that looks like a link.
 */
type ContentItem<PageId extends string> =
  | string
  | LabelItem
  | HeaderItem
  | DividerItem
  | SpacerItem
  | ImageItem
  | ButtonItem<PageId>
  | ToggleItem
  | SliderItem
  | DropdownItem
  | TextFieldItem;

interface Page<PageId extends string> {
  title?: string;
  /** Default image for buttons that link to this page. The pack defaults to the menu's `defaultPack`. */
  image?: MenuImage;
  /** Buttons that link to this page are left out when this returns false. */
  condition?: (player: Player) => boolean;
  content?: ContentItem<PageId>[];
}

/** What a page callback receives. Destructure what you need: `({ player, menu }) => ...` */
export interface PageEvent<PageId extends string = string> {
  player: Player;
  /** The menu this page belongs to, e.g. to reach `menu.memory`. */
  menu: EasyMenu<PageId>;
  /** The pages visited before this one (most recent last). */
  history: PageId[];
}

/** A page, or a function that builds it from an event. */
type PageSource<PageId extends string> = Page<PageId> | ((event: PageEvent<PageId>) => Page<PageId>);

interface BackButton {
  enabled?: boolean;
  label: FormText;
  image?: MenuImage;
  /** Adds a divider above the back button. */
  divider?: boolean;
}

interface MenuSettings {
  /** Adds a button that returns to the previous page, shown when there is one. */
  backButton?: BackButton;
  /** Resource pack used for every image that doesn't name its own pack. */
  defaultPack?: ImagePack;
  /** Runs when the menu closes, for any reason. */
  onClose?: (player: Player, reason: DataDrivenScreenClosedReason) => void;
}

interface MenuData<PageId extends string> {
  settings?: MenuSettings;
  // NoInfer: PageId is taken from the page keys only, so a bad `link` is an error (TypeScript 5.4+)
  pages: Record<PageId, PageSource<NoInfer<PageId>>>;
}

/* ------------------------------- SHORTHAND ------------------------------- */

const LINK_SHORTHAND = /^\[(.*)\]\((.+)\)$/;

/** Turns a shorthand string into the same object you could have written by hand. */
function parseShorthand<PageId extends string>(text: string): Exclude<ContentItem<PageId>, string> {
  const link = text.match(LINK_SHORTHAND);
  if (link) {
    return { type: "button", label: link[1] || undefined, link: link[2] as PageId | "exit" | "back" };
  }
  if (text.startsWith("# ")) return { type: "header", text: text.slice(2) };
  if (text === "---") return { type: "divider" };
  if (text === "~") return { type: "spacer" };
  return { type: "label", text };
}

/* --------------------------------- MENU --------------------------------- */

/** One EasyMenu belongs to one player, so `memory` is per player. */
export class EasyMenu<PageId extends string = string> {
  player: Player;
  settings: MenuSettings;
  pages: Record<PageId, PageSource<PageId>>;
  memory: Record<string, unknown> = {};

  constructor(player: Player, menuData: MenuData<PageId>) {
    this.player = player;
    this.settings = menuData.settings ?? {};
    this.pages = menuData.pages;
  }

  showForm(startPageId: PageId, history: PageId[] = []) {
    const player = this.player;
    if (!this.pages[startPageId]) {
      console.warn(`Page ${startPageId} not found`);
      return;
    }

    const pageIds = Object.keys(this.pages) as PageId[];
    const resolved = {} as Record<PageId, Page<PageId>>;
    for (const id of pageIds) {
      const source = this.pages[id];
      // cast needed: Page has only optional fields, so TypeScript can't rule out a function here
      resolved[id] = typeof source === "function" ? source({ player, menu: this, history }) : (source as Page<PageId>);
    }

    const formTitle = new ObservableString(resolved[startPageId].title ?? "");
    const form = new CustomForm(player, formTitle);

    // one visibility observable per page, it alone drives every element on that page
    const pageVisible = {} as Record<PageId, ObservableBoolean>;
    const backVisible = new ObservableBoolean(history.length > 0);
    let currentPage = startPageId;

    // fills in the default pack, an image with no pack anywhere is skipped
    const resolveImage = (image?: MenuImage): ImageDetails | undefined => {
      if (!image) return undefined;
      const imagePackId = image.imagePackId ?? this.settings.defaultPack;
      if (imagePackId === undefined) {
        console.warn("EasyMenu: image skipped, it has no pack and the menu has no defaultPack");
        return undefined;
      }
      return { ...image, imagePackId };
    };

    const setPage = (pageId: PageId) => {
      currentPage = pageId;
      formTitle.setData(resolved[pageId].title ?? "");
      for (const id of pageIds) {
        pageVisible[id].setData(id === pageId);
      }
      backVisible.setData(history.length > 0);
    };

    const navigate = (link: PageId | "exit" | "back") => {
      if (link === "exit") {
        form.close();
      } else if (link === "back") {
        const previous = history.pop();
        if (previous !== undefined) setPage(previous);
      } else if (link !== currentPage) {
        history.push(currentPage);
        setPage(link);
      }
    };

    /* ----------------------------- GENERATE CONTENT ----------------------------- */
    for (const pageId of pageIds) {
      const page = resolved[pageId];
      const visible = new ObservableBoolean(pageId === startPageId);
      pageVisible[pageId] = visible;

      for (const rawItem of page.content ?? []) {
        // shorthand strings become the same objects you could write by hand
        const item = typeof rawItem === "string" ? parseShorthand<PageId>(rawItem) : rawItem;

        // buttons check their condition below, since it can fall back to the linked page's
        if (item.type !== "button" && item.condition && !item.condition(player)) continue;

        switch (item.type) {
          case "label":
            form.label(item.text, { ...item.options, visible });
            break;
          case "header":
            form.header(item.text, { ...item.options, visible });
            break;
          case "divider":
            form.divider({ ...item.options, visible });
            break;
          case "spacer":
            form.spacer({ ...item.options, visible });
            break;
          case "image": {
            const pack = item.pack ?? this.settings.defaultPack;
            if (pack === undefined) {
              console.warn("EasyMenu: image skipped, it has no pack and the menu has no defaultPack");
              break;
            }
            form.image(item.src, pack, { ...item.options, visible });
            break;
          }
          case "button": {
            const link = item.link ?? pageId;
            // reserved links and missing pages have no page data to inherit from
            const linkedPage = link !== "exit" && link !== "back" ? resolved[link as PageId] : undefined;
            if (link !== "exit" && link !== "back" && !linkedPage) {
              console.warn(`EasyMenu: button on page "${pageId}" links to unknown page "${link}"`);
              break;
            }

            const condition = item.condition ?? linkedPage?.condition;
            if (condition && !condition(player)) break;

            const label = item.label ?? linkedPage?.title ?? link;
            const image = resolveImage(item.image ?? linkedPage?.image);

            form.button(
              label,
              () => {
                item.onClick?.(player);
                navigate(link);
              },
              { ...item.options, ...(image && { imageDetails: image }), visible }
            );
            break;
          }
          case "toggle":
            form.toggle(item.label, item.toggled, { ...item.options, visible });
            break;
          case "slider":
            form.slider(item.label, item.value, item.min, item.max, { ...item.options, visible });
            break;
          case "dropdown":
            form.dropdown(item.label, item.value, item.items, { ...item.options, visible });
            break;
          case "textField":
            form.textField(item.label, item.text, { ...item.options, visible });
            break;
        }
      }
    }

    /* ------------------------------- BACK BUTTON ------------------------------- */
    // Added once at the end, so it sits under whichever page is showing.
    // Only visible when there is a previous page in the history.
    if (this.settings.backButton?.enabled) {
      if (this.settings.backButton.divider) form.divider({ visible: backVisible });
      const backImage = resolveImage(this.settings.backButton.image);
      form.button(this.settings.backButton.label, () => navigate("back"), {
        ...(backImage && { imageDetails: backImage }),
        visible: backVisible,
      });
    }

    /* -------------------------------- SHOW FORM -------------------------------- */
    form
      .show()
      .then((reason) => this.settings.onClose?.(player, reason))
      .catch((error) => {
        player.sendMessage(`Failed to show menu: ${error}`);
      });
  }
}
