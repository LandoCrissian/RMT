# RMT design release 003

The Outskirts storefront uses the existing WF008 community build and the original gameplay captures in `public/social`. The full-screen viewer preserves the source aspect ratios. Playing, changing tabs and closing the viewer do not clear the feedback draft. Multiple topics are an additive field on the existing WF008 feedback format. Current and archived records, the owner-only inbox, daily submission deduplication and privacy checks are retained. No schema migration, wallet flow, checkout, financial operation, support contact or deployment setting is added by this release.

## Reviewed project sources

| Listing | Destinations and relationship | Verified Robinhood Chain ERC-721 |
| --- | --- | --- |
| Hood Survivors | [Project site](https://hoodsurvivors.xyz/) and [OpenSea](https://opensea.io/collection/hood-survivors-rh) link to each other. The project site links to Mr.BRC’s public profile. RMT does not claim legal ownership or publish a separate social link. | `0x2d77097530512dd9d3dbc6e80c36d5c9ce26effb` |
| FOMO4NFT | [Application](https://fomo4nft.com/), [OnChain Launchpad](https://launch.fomo4nft.com/launch), [documentation](https://launch.fomo4nft.com/docs). The documentation describes Chain Society, which is associated here with the builder under one profile. | Not a collection |
| Chain Society | [OpenSea](https://opensea.io/collection/chain-society). Collection quotes are explicitly labeled Chain Society under FOMO4NFT. No separate directory listing. | `0x42411286529e1da56c7c8c7535737961b2e06955` |

The marketplace asset routes identify the same contracts as the public Robinhood Chain RPC (`eth_chainId` `0x1237`, nonempty deployed bytecode, matching `name()` results). The two pins extend the existing read-only floor and collection offer rotation. They do not change the per-run request budget, historical evidence, or the sales/trend cohort. Missing quotes remain unavailable. Historical Radar IDs remain addressable without duplicating these two contracts in the storefront.

`@FOMO4NFT` is omitted from the public listing. X did not return the profile during direct verification and none of the reviewed first-party FOMO4NFT pages published that handle. Indexed mirrors are corroboration, not the verified destination. No other profile was substituted.

Artwork comes from these original files, re-encoded for the web without changing composition.

- [FOMO4NFT launchpad hero](https://launch.fomo4nft.com/launch-hero.webp)
- [Hood Survivors banner](https://i2c.seadn.io/collection/hood-survivors-rh/image_type_hero_desktop/679c6eaa7d1c2b5493d3baf1157143/b6679c6eaa7d1c2b5493d3baf1157143.png?w=1400) and [collection icon](https://i2c.seadn.io/robinhood/0x2d77097530512dd9d3dbc6e80c36d5c9ce26effb/e17c2cef3a77e34688b58e6adcbd9b/eae17c2cef3a77e34688b58e6adcbd9b.png?w=512)
- [Chain Society collection icon](https://i2c.seadn.io/collection/chain-society/image_type_logo/ae1c064b4672d6d9c1d93e47b1d18a/27ae1c064b4672d6d9c1d93e47b1d18a.png?w=512)

For new checked-in cover artwork regenerate the card palette with `node scripts/build-project-palette.mjs`. Administrator accent settings take precedence. Untinted published media and project link behavior remain unchanged.
