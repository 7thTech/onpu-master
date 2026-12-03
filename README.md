# おんぷマスター

楽譜を見て、音を聴いて、鍵盤やリズムを練習できる日本語の学習アプリです。初期収録は110枚、11カテゴリーです。子供モードと通常表示、複数のローカルプロフィールに対応します。

## 用意するもの

- **このPCで試す**　Node.js とブラウザーは既にあります。アカウント、APIキー、外部音源、データベースの設定は不要です。
- **別のPCで開発する**　[Node.js 24 LTS](https://nodejs.org/en/download) をインストールし、ターミナルで `node --version` と `npm --version` を確認します。ソース一式を新しいPCに移動してから、次のコマンドを実行してください。
- **スマートフォンで使う**　公開先の HTTPS URL と Safari または Chrome を用意します。公開方法はこの下にあります。

## このPCで使う

PowerShell で実行します。

```powershell
Set-Location 'H:\Codex\onpu-master'
npm run preview -- --host 127.0.0.1 --port 4173
```

[おんぷマスターを開く](http://127.0.0.1:4173/) からアクセスします。終了するには PowerShell で Ctrl+C を押します。

新規に展開したソースからビルドする場合は、プロジェクトのフォルダーで `npm ci` と `npm run build` を先に実行します。依存関係を更新する場合は `npm install` を使います。開発中は `npm run dev` で起動できます。オフラインの動作確認には本番ビルドのプレビューを使用し、初回は「オフラインでも つかえます。」が表示されるまで待ちます。

## GitHub Pages で使う

[おんぷマスターを開く](https://7thtech.github.io/onpu-master/) から利用できます。リポジトリの `main` に変更を反映すると、GitHub Actions がテストとビルドを実行し、GitHub Pages を更新します。

## 別のホスティングに公開する

Cloudflare Pages の Direct Upload を使う場合の手順です。ホスティングの管理者だけ Cloudflare アカウントが必要です。標準の `pages.dev` URL を使えるため、独自ドメインの購入は任意です。

1. このプロジェクトで `npm run build` を実行します。
2. Cloudflare にログインして **Workers & Pages** を開き、Pages の **Direct Upload**（ファイルのドラッグ＆ドロップ）を選びます。プロジェクト名を入力します。
3. `H:\Codex\onpu-master\dist` フォルダーをアップロードし、完了後に発行された HTTPS URL を開きます。 [Cloudflare Pages の手順](https://developers.cloudflare.com/pages/get-started/direct-upload/)
4. iPhone では Safari の共有メニューから「ホーム画面に追加」を選びます。「Webアプリとして開く」が表示された場合はオンにして追加します。 [Apple の手順](https://support.apple.com/ja-jp/guide/iphone/iphea86e5236/ios)
5. Android では Chrome のメニューから「ホーム画面に追加」「インストール」と進みます。 [Google の手順](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=ja)

既存の静的ホスティングを使う場合は、HTTPS サイトのルートに `dist` の内容を配置します。Vercel にソースを接続する場合の設定は、フレームワーク **Vite**、ビルド **npm run build**、出力 **dist** です。

## 学習と保存

- 読譜、暗記カード、記号の名前・意味、鍵盤、音価、リズム、音当て、高低、ステップ・スキップ、苦手克服、総合テストの12モードがあります。
- 学習記録はアクセス先のURLとブラウザーの組み合わせごとに IndexedDB に保存します。設定から JSON バックアップを作成し、別の端末やURLで復元できます。復元時にはその保存先の全プロフィールと履歴を置き換えます。
- 音は最初のタップやクリックから再生できます。リズムで端末から音が遅れて聞こえる場合は、設定の補正値をプラス方向に調整します。
- 楽譜と合成音は初回のキャッシュ後にオフラインで使えます。読み上げ用の日本語音声は端末が提供するものを利用します。

## 開発と検証

```powershell
npm install
npm run lint
npm run typecheck
npm run test
npx playwright install chromium webkit
npm run test:e2e
npm run build
```

Playwright は PC と Android 縦画面の Chromium、iPhone 縦画面の WebKit を使用します。実機確認はブラウザーの音声出力、日本語の読み上げ、ホーム画面追加、アプリを閉じた後のオフライン再起動を対象にしてください。

仕様書は [docs/SPEC.md](docs/SPEC.md)、実装順序と採用した初期値は [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) にあります。

## 音楽フォント

Bravura は Steinberg Media Technologies GmbH のフォントです。SIL Open Font License 1.1 は [同梱ライセンス](public/fonts/Bravura-LICENSE.txt) を参照してください。 [公式リポジトリ](https://github.com/steinbergmedia/bravura)
