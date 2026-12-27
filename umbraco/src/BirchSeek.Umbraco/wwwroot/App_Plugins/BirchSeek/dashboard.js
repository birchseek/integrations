import { css, html, LitElement, nothing } from "@umbraco-cms/backoffice/external/lit";
import { UmbElementMixin } from "@umbraco-cms/backoffice/element-api";
import { umbHttpClient } from "@umbraco-cms/backoffice/http-client";
import { UMB_NOTIFICATION_CONTEXT } from "@umbraco-cms/backoffice/notification";
import "@umbraco-cms/backoffice/document";

const API = {
  url: "/umbraco/management/api/v1/birchseek/settings",
  security: [{ scheme: "bearer", type: "http" }],
};

const TEXT = ["Umbraco.TextBox", "Umbraco.TextArea"];
const PROPERTIES = [
  { key: "body", label: "Text", editors: ["Umbraco.RichText", "Umbraco.MarkdownEditor"], required: true },
  { key: "title", label: "Title", editors: TEXT, help: "The document name is always the title." },
  { key: "excerpt", label: "Excerpt", editors: TEXT },
  { key: "image", label: "Featured image", editors: ["Umbraco.MediaPicker3"] },
  { key: "tags", label: "Tags", editors: ["Umbraco.Tags"] },
  { key: "author", label: "Author", editors: TEXT },
  {
    key: "publishDate",
    label: "Publish date",
    editors: ["Umbraco.DateTime", "Umbraco.DateTimeUnspecified", "Umbraco.DateTimeWithTimeZone", "Umbraco.DateOnly"],
  },
  { key: "seoTitle", label: "SEO title", editors: TEXT },
  { key: "seoDescription", label: "SEO description", editors: TEXT },
];

class BirchSeekDashboard extends UmbElementMixin(LitElement) {
  static properties = {
    _view: { state: true },
    _settings: { state: true },
    _error: { state: true },
    _saving: { state: true },
  };

  #notifications;

  constructor() {
    super();
    this.consumeContext(UMB_NOTIFICATION_CONTEXT, (context) => (this.#notifications = context));
  }

  connectedCallback() {
    super.connectedCallback();
    this.#load();
  }

  async #load() {
    const { data, error } = await umbHttpClient.get(API);
    this._error = error ? "The settings did not load." : undefined;
    this._view = data;
    this._settings = data?.settings;
  }

  #change(patch) {
    this._settings = { ...this._settings, ...patch };
  }

  #changeProperty(key, alias) {
    this.#change({ properties: { ...this._settings.properties, [key]: alias } });
  }

  async #save(event) {
    event.preventDefault();
    const secret = this.renderRoot.querySelector("#secret");
    this._saving = true;
    const { error } = await umbHttpClient.put({
      ...API,
      headers: { "Content-Type": "application/json" },
      body: { settings: this._settings, secret: secret.value },
    });
    this._saving = false;
    this.#notifications?.peek(error ? "danger" : "positive", {
      data: { message: error ? (error.title ?? "The settings were not saved.") : "Settings saved" },
    });
    if (!error) {
      secret.value = "";
      this.#load();
    }
  }

  #copy() {
    navigator.clipboard?.writeText(this._view.endpoint);
    this.#notifications?.peek("positive", { data: { message: "Endpoint URL copied" } });
  }

  render() {
    if (this._error) return html`<uui-box headline="BirchSeek">${this._error}</uui-box>`;
    if (!this._view) return html`<uui-loader></uui-loader>`;
    return html`<form @submit=${this.#save}>
      ${this.#renderConnect()} ${this.#renderArticles()} ${this.#renderProperties()}
      <uui-button type="submit" look="primary" color="positive" label="Save" .state=${this._saving ? "waiting" : undefined}></uui-button>
    </form>`;
  }

  #renderConnect() {
    return html`<uui-box headline="Connect this site">
      <ol>
        <li>In BirchSeek, add a Webhook connector with the endpoint URL below.</li>
        <li>Paste its signing secret here, select the document type and the text property, and save.</li>
        <li>In BirchSeek, click <strong>Send a test</strong>.</li>
      </ol>
      ${this.#row(
        "Endpoint URL",
        html`<div class="line">
          <uui-input id="endpoint" label="Endpoint URL" readonly .value=${this._view.endpoint}></uui-input>
          <uui-button look="secondary" label="Copy" @click=${this.#copy}></uui-button>
        </div>`,
      )}
      ${this.#row(
        "Signing secret",
        html`<uui-input
          id="secret"
          type="password"
          label="Signing secret"
          autocomplete="new-password"
          placeholder=${this._view.hasSecret ? "A secret is saved. Type a new one to replace it." : ""}
        ></uui-input>`,
        "BirchSeek shows the secret one time, when you make the Webhook connector.",
      )}
      ${this.#row("Last delivery", this.#renderDelivery())}
    </uui-box>`;
  }

  #renderDelivery() {
    const delivery = this._view.lastDelivery;
    if (!delivery) return html`No article received yet.`;
    const time = new Date(delivery.received).toLocaleString();
    const result = delivery.accepted
      ? JSON.parse(delivery.result).Status === "published" ? "Published." : "Saved as a draft."
      : `Failed: ${delivery.result}`;
    return html`${time}, ${delivery.title}. ${result}`;
  }

  #renderArticles() {
    const types = this._view.documentTypes;
    return html`<uui-box headline="New articles">
      ${this.#row(
        "Document type",
        this.#select("Document type", types.map((type) => [type.alias, type.name]), this._settings.documentType, (alias) =>
          this.#change({ documentType: alias }),
        ),
      )}
      ${this.#row(
        "Parent page",
        html`<umb-input-document
          max="1"
          .value=${this._settings.parentKey ?? ""}
          @change=${(event) => this.#change({ parentKey: event.target.value || null })}
        ></umb-input-document>`,
        "New articles go below this page. Empty: at the root.",
      )}
      ${this.#row(
        "Publish at once",
        this.#toggle("Publish at once", "publish"),
        "For a new article only. When this is off, a new article is a draft. An update keeps the status that you set.",
      )}
      ${this.#row(
        "Author",
        html`<uui-input
          label="Author"
          .value=${this._settings.author}
          @input=${(event) => this.#change({ author: event.target.value })}
        ></uui-input>`,
        "Empty: the author that BirchSeek sends.",
      )}
      ${this.#row(
        "Add missing meta tags",
        this.#toggle("Add missing meta tags", "addMetaTags"),
        "Adds the description, the canonical link and the Open Graph tags to the page of an article, when the page does not have them.",
      )}
    </uui-box>`;
  }

  #renderProperties() {
    const type = this._view.documentTypes.find((candidate) => candidate.alias === this._settings.documentType);
    if (!type) return nothing;
    return html`<uui-box headline="Properties">
      ${PROPERTIES.map(({ key, label, editors, required, help }) =>
        this.#row(
          label,
          this.#select(
            label,
            type.properties.filter((property) => editors.includes(property.editor)).map((property) => [property.alias, property.name]),
            this._settings.properties[key],
            (alias) => this.#changeProperty(key, alias),
            required ? "Select a property" : "Do not save",
          ),
          help,
        ),
      )}
    </uui-box>`;
  }

  #toggle(label, key) {
    return html`<uui-toggle
      label=${label}
      ?checked=${this._settings[key]}
      @change=${(event) => this.#change({ [key]: event.target.checked })}
    ></uui-toggle>`;
  }

  #select(label, options, selected, onChange, empty = "Select") {
    const all = [["", empty], ...options].map(([value, name]) => ({ name, value, selected: value === (selected ?? "") }));
    return html`<uui-select label=${label} .options=${all} @change=${(event) => onChange(event.target.value)}></uui-select>`;
  }

  #row(label, control, help) {
    return html`<umb-property-layout label=${label} description=${help ?? ""}><div slot="editor">${control}</div></umb-property-layout>`;
  }

  static styles = css`
    :host {
      display: block;
      padding: var(--uui-size-layout-1);
    }
    uui-box {
      margin-bottom: var(--uui-size-layout-1);
    }
    ol {
      margin: 0;
      padding-left: var(--uui-size-6);
    }
    .line {
      display: flex;
      gap: var(--uui-size-3);
    }
    uui-input,
    uui-select {
      width: 100%;
    }
  `;
}

customElements.define("birchseek-dashboard", BirchSeekDashboard);
