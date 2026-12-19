/** What Kita's JSX types leave out and the views use: microdata, `media` on theme colours, `sizes`, the map element. */
declare namespace JSX {
  interface HtmlTag {
    itemscope?: undefined | boolean
    itemprop?: undefined | string
    itemtype?: undefined | string
  }

  interface HtmlMetaTag {
    media?: undefined | string
  }

  interface HtmlImageTag {
    sizes?: undefined | string
  }

  interface IntrinsicElements {
    /** The BayernAtlas web component (EventMapSection). */
    'bayern-atlas': HtmlTag & { c?: string; z?: string; ec_map_activation?: string; ec_link_to_app?: string }
  }
}
