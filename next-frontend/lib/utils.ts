import { createCn } from "cn/config";

export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display",
            "heading-h1",
            "heading-h2",
            "heading-h3",
            "body-lg",
            "body-md",
            "caption",
            "label-md",
            "label-lg",
            "label-xl",
            "label-2xl",
            "helper",
            "overlay",
          ],
        },
      ],
      shadow: [
        {
          shadow: [
            "card",
            "drawer-left",
            "button-focus",
            "showcase-card",
            "focus-ring",
          ],
        },
      ],
    },
  },
});
