# Umbraco Marketplace

The rules were read on 2026-12-27:
https://docs.umbraco.com/umbraco-dxp/marketplace/listing-your-package. The marketplace has the package type
"Integration" for a package that connects Umbraco to an external service on which the customer has an
account. So a package for a paid service is allowed.

The marketplace has no form and no sign-in. It reads NuGet each day: every package with the tag
`umbraco-marketplace` that depends on Umbraco. It reads the other fields from `umbraco-marketplace.json`,
in the folder that the NuGet project URL gives.

| Field | Value | Where it comes from |
| --- | --- | --- |
| Package ID | BirchSeek.Umbraco | NuGet |
| Title | BirchSeek | `umbraco-marketplace.json` |
| Description | Receives articles from BirchSeek and saves them as Umbraco documents, with images, tags, SEO fields and structured data. Article delivery needs a paid BirchSeek plan. | `umbraco-marketplace.json` |
| Category | Editor Tools | `umbraco-marketplace.json` |
| Alternate category | Campaign & Marketing | `umbraco-marketplace.json` |
| Package type | Integration | `umbraco-marketplace.json` |
| License type | Free (the package is MIT; the service needs a paid plan) | `umbraco-marketplace.json` |
| Readme | `README.md` | NuGet |
| Icon | `icon.png` (256 x 256) | NuGet |
| Screenshots | 3, 1440 x 900 | `umbraco-marketplace.json` |
| Umbraco versions | 17 (17.9 or later) and 19, not 18 | NuGet dependencies |
| Support | https://github.com/birchseek/integrations/issues, contact@birchseek.com | `umbraco-marketplace.json` |

Privacy: the package sends no data about the site or its visitors to BirchSeek. The answer to a delivery has
the document key, the status and the address of the document. It downloads images from
api.birchseek.com. It has no tracking.

Release notes: First version, for Umbraco 17 and 19.

## Test without an account

```sh
git clone https://github.com/birchseek/integrations && cd integrations
node tools/deliver.mjs --url https://YOUR-SITE/birchseek/deliver --secret whsec_test --event article
```

Type the same secret on the dashboard first.

## Steps

1. The NuGet account is `BirchSeek`. The first version was uploaded on https://www.nuget.org/packages/manage/upload.
2. New versions: raise the version (`README.md`, "Development") and push.
   `.github/workflows/publish-nuget.yml` publishes it with trusted publishing (policy "BirchSeek packages" on
   nuget.org), so there is no key.
3. Check the listing at https://marketplace.umbraco.com/validate with the package ID.
4. The package is in the marketplace within 24 hours.

## Package

`dotnet pack src/BirchSeek.Umbraco -c Release` makes `dist/BirchSeek.Umbraco.1.0.1.nupkg`.
