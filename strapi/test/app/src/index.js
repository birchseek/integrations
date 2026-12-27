module.exports = {
  register({ strapi }) {
    // Stands for an editor that stores HTML.
    strapi.customFields.register({ name: "html", type: "richtext" });
  },
};
