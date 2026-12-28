import type { Text } from './types';

/** [serviceA, serviceB, English, Japanese]. Order does not matter; lookup is symmetric. */
type Row = [string, string, string, string];

const rows: Row[] = [
  // Messaging & events
  ['sqs', 'sns', 'SQS holds each message until one consumer pulls it; SNS pushes a copy to every subscriber at once.', 'SQSは1つの受け手が取りに来るまでためる。SNSは購読者全員へ一斉に押し届ける。'],
  ['sqs', 'eventbridge', 'SQS buffers work for one consumer group; EventBridge reads each event and routes it to matching targets.', 'SQSは1つの受け手グループのために仕事をためる。EventBridgeは中身を読み、合う宛先へ振り分ける。'],
  ['sqs', 'kinesis-data-streams', 'In SQS a message is deleted once processed; in Kinesis Data Streams records stay, so many readers can replay them in order.', 'SQSは処理が済めばメッセージを削除する。Kinesis Data Streamsは残るので、複数の読み手が順に読み直せる。'],
  ['sqs', 'step-functions', 'SQS passes a job along and forgets the big picture; Step Functions remembers which step the whole process is on.', 'SQSは仕事を渡すだけで全体は知らない。Step Functionsは処理全体がどの段階かを覚えている。'],
  ['sns', 'eventbridge', 'SNS is high-throughput fan-out to subscribers, including SMS and email; EventBridge adds rich routing rules and AWS and SaaS event sources.', 'SNSはSMSやメールも含む大量の一斉配信。EventBridgeは細かな振り分けルールと、AWSやSaaSのイベント源が強み。'],
  ['sns', 'kinesis-data-streams', 'SNS delivers and moves on; Kinesis Data Streams keeps ordered records for consumers to read at their own position.', 'SNSは届けたら終わり。Kinesis Data Streamsは順序を保って残し、読み手が自分の位置から読む。'],
  ['eventbridge', 'step-functions', 'EventBridge lets services react independently (choreography); Step Functions directs them in order (orchestration).', 'EventBridgeは各サービスが自分で反応する形（コレオグラフィ）。Step Functionsは順番に指揮する形（オーケストレーション）。'],
  ['eventbridge', 'kinesis-data-streams', 'EventBridge routes discrete business events by content; Kinesis Data Streams carries continuous high-volume data in order.', 'EventBridgeは個々の業務イベントを内容で振り分ける。Kinesis Data Streamsは大量の連続データを順序どおり流す。'],
  // Compute
  ['lambda', 'fargate', 'Lambda runs a function per event, up to 15 minutes; Fargate runs a whole container for as long as you need.', 'Lambdaはイベントごとに関数を最長15分動かす。Fargateはコンテナ全体を必要なだけ動かし続ける。'],
  ['lambda', 'ec2', 'With Lambda you bring code and AWS owns the server; with EC2 the server, OS and patches are yours.', 'Lambdaはコードを渡すだけで、サーバーはAWS持ち。EC2はサーバーもOSもパッチも自分持ち。'],
  ['lambda', 'step-functions', 'Lambda does the work of one step; Step Functions decides which step comes next.', 'Lambdaは1ステップの作業をする側。Step Functionsは次にどのステップへ進むかを決める側。'],
  ['lambda', 'batch', 'Lambda suits short, immediate events; AWS Batch suits long, heavy jobs that can wait in a queue.', 'Lambdaは短くてすぐ動く処理向き。AWS Batchは順番待ちできる、長くて重いジョブ向き。'],
  ['lambda', 'app-runner', 'Lambda wakes per event; App Runner keeps a web service listening for requests.', 'Lambdaはイベントのたびに起きる。App RunnerはWebサービスとしてリクエストを待ち続ける。'],
  ['ecs', 'fargate', 'ECS decides what runs and how many; Fargate is the serverless capacity it runs on. They are often used together.', 'ECSは何をいくつ動かすかを決める司令塔。Fargateはその足元のサーバーレスな実行環境。一緒に使うことも多い。'],
  ['ecs', 'ec2', 'ECS manages containers; EC2 provides the virtual machines, which can also be the capacity under ECS.', 'ECSはコンテナを管理する。EC2は仮想マシンで、ECSの足元の計算資源にもなる。'],
  ['ecs', 'app-runner', 'ECS exposes clusters, tasks and networking for you to tune; App Runner hides them behind a single web service.', 'ECSはクラスターやタスク、ネットワークを細かく調整できる。App Runnerはそれを隠し、1つのWebサービスとして見せる。'],
  ['ecs', 'batch', 'ECS keeps long-running services alive; AWS Batch runs jobs to completion and then releases the compute.', 'ECSは常駐サービスを動かし続ける。AWS Batchはジョブを最後まで実行し、終われば計算資源を手放す。'],
  ['fargate', 'ec2', 'Fargate hides the host completely; EC2 gives you the host, its OS and its special hardware.', 'Fargateはホストを完全に隠す。EC2はホストもOSも特殊なハードウェアも、手元で扱える。'],
  ['fargate', 'app-runner', 'Fargate is capacity you wire up through ECS or EKS; App Runner bundles the load balancer, TLS and deployment.', 'FargateはECSやEKSから使う実行環境。App Runnerはロードバランサー、TLS、デプロイまで込み。'],
  ['fargate', 'batch', 'Fargate provides capacity for a container; AWS Batch queues the jobs and can use Fargate to run them.', 'Fargateはコンテナに計算資源を貸す。AWS Batchはジョブを並べ、実行先としてFargateも使える。'],
  ['ec2', 'batch', 'EC2 gives you servers to manage; AWS Batch starts and stops them for you to match the job queue.', 'EC2はサーバーを自分で管理する。AWS Batchはジョブの列に合わせて起動も停止も代行する。'],
  // Networking & edge
  ['alb', 'nlb', 'ALB reads HTTP and routes by path or host (layer 7); NLB forwards TCP/UDP connections with static IPs (layer 4).', 'ALBはHTTPを読み、パスやホストで振り分ける（L7）。NLBはTCP/UDPの接続を固定IPで通す（L4）。'],
  ['alb', 'api-gateway', 'ALB spreads web traffic over servers at low cost per request; API Gateway adds usage plans, API keys and request validation.', 'ALBはWeb通信をサーバーへ割安に分散する。API Gatewayは使用量プラン、APIキー、リクエスト検証を加える。'],
  ['alb', 'cloudfront', 'ALB balances requests inside one Region; CloudFront caches responses at edge locations worldwide.', 'ALBは1つのリージョン内でリクエストを分散する。CloudFrontは世界中のエッジで応答をキャッシュする。'],
  ['alb', 'route53', 'Route 53 answers "which address?" before the connection; ALB handles the request once it arrives.', 'Route 53は接続前に「どの住所？」へ答える。ALBは届いたリクエストをさばく。'],
  ['nlb', 'route53', 'NLB carries the actual connections; Route 53 only returns DNS answers and never touches the traffic.', 'NLBは実際の接続を運ぶ。Route 53はDNSの答えを返すだけで、通信には触れない。'],
  ['nlb', 'api-gateway', 'NLB forwards raw TCP/UDP without understanding it; API Gateway understands, checks and limits each API call.', 'NLBはTCP/UDPを中身を見ずに通す。API GatewayはAPI呼び出しを理解し、検査し、制限する。'],
  ['cloudfront', 'route53', 'Route 53 tells the browser where to go; CloudFront is where it goes to fetch cached content.', 'Route 53はブラウザに行き先を教える。CloudFrontはその行き先で、キャッシュした内容を返す。'],
  ['cloudfront', 'api-gateway', 'CloudFront speeds up delivery by caching at the edge; API Gateway governs who may call an API and how often.', 'CloudFrontはエッジのキャッシュで配信を速くする。API Gatewayは誰がどれだけAPIを呼べるかを管理する。'],
  ['cloudfront', 's3', 'S3 is where the files live; CloudFront keeps copies near users and is often placed in front of S3.', 'S3はファイルの置き場所。CloudFrontは利用者の近くに写しを置く。S3の前に置くのが定番。'],
  ['cloudfront', 'elasticache', 'CloudFront caches HTTP responses near users; ElastiCache caches data near your application servers.', 'CloudFrontは利用者の近くでHTTPの応答をキャッシュする。ElastiCacheはアプリのそばでデータをキャッシュする。'],
  ['vpc', 'waf', 'VPC security groups filter by IP and port; AWS WAF inspects the contents of HTTP requests.', 'VPCのセキュリティグループはIPとポートで制限する。WAFはHTTPリクエストの中身を調べる。'],
  ['vpc', 'iam', 'VPC controls which network paths exist; IAM controls which AWS API actions are allowed.', 'VPCはネットワークの通り道を決める。IAMは許可するAWS APIの操作を決める。'],
  ['api-gateway', 'waf', 'API Gateway manages legitimate callers and their quotas; WAF blocks malicious request patterns in front of it.', 'API Gatewayは正規の利用者と上限を管理する。WAFはその手前で悪意あるリクエストを止める。'],
  ['api-gateway', 'cognito', 'Cognito signs users in and issues tokens; API Gateway checks those tokens before letting a call through.', 'Cognitoは利用者をサインインさせ、トークンを発行する。API Gatewayは呼び出しを通す前に、それを確認する。'],
  // Storage & database
  ['s3', 'ebs', 'S3 stores whole objects over HTTP for any client; EBS is a disk attached to a server.', 'S3はHTTPでどこからでもオブジェクト単位に扱う。EBSはサーバーに取り付けるディスク。'],
  ['s3', 'efs', 'S3 offers objects by key through an API; EFS offers folders and files that many servers mount.', 'S3はAPIでキーを指定してオブジェクトを扱う。EFSは多数のサーバーがマウントするフォルダーとファイル。'],
  ['s3', 'dynamodb', 'S3 suits large files; DynamoDB suits small items you look up and update in milliseconds.', 'S3は大きなファイル向き。DynamoDBはミリ秒で検索・更新する小さな項目向き。'],
  ['s3', 'athena', 'S3 stores the files; Athena runs SQL over them where they are.', 'S3はファイルを保管する側。Athenaは置いたままのファイルにSQLを実行する側。'],
  ['ebs', 'efs', 'EBS is normally a disk for one instance in one Availability Zone; EFS is a file system shared by many across zones.', 'EBSは基本的に1つのAZで1台のためのディスク。EFSはAZをまたいで多数が共有するファイルシステム。'],
  ['ebs', 'ec2', 'EC2 is the server that computes; EBS is the disk that keeps its data after a stop.', 'EC2は計算するサーバー。EBSは停止後もデータを残すディスク。'],
  ['rds', 'aurora', 'RDS runs standard engines, including Oracle and SQL Server; Aurora is AWS-built, MySQL/PostgreSQL only, with shared distributed storage.', 'RDSはOracleやSQL Serverを含む標準エンジンを動かす。AuroraはAWS製のMySQL/PostgreSQL互換で、分散ストレージを共有する。'],
  ['rds', 'dynamodb', 'RDS gives you SQL, joins and flexible queries; DynamoDB gives you predictable speed for key-based access at any scale.', 'RDSはSQL、JOIN、柔軟な問い合わせが強み。DynamoDBは規模によらず、キーでの読み書きが安定して速い。'],
  ['rds', 'redshift', 'RDS handles many small transactions (OLTP); Redshift scans huge tables for analytics (OLAP).', 'RDSは小さな取引を大量にさばく（OLTP）。Redshiftは巨大な表を読んで分析する（OLAP）。'],
  ['rds', 'ec2', 'A database on EC2 leaves patches and backups to you; RDS does them but does not give you the OS.', 'EC2上のDBは、パッチもバックアップも自分の仕事。RDSは代行する代わりに、OSは触らせない。'],
  ['aurora', 'dynamodb', 'Aurora is relational, with SQL and joins; DynamoDB is NoSQL, designed around keys you know in advance.', 'AuroraはSQLとJOINが使えるリレーショナル。DynamoDBは、決まったキーを軸に設計するNoSQL。'],
  ['aurora', 'redshift', 'Aurora runs your application\'s transactions; Redshift runs heavy analytics over years of data.', 'Auroraはアプリの取引を処理する。Redshiftは何年分ものデータの重い分析を担う。'],
  ['aurora', 'elasticache', 'Aurora is the durable source of truth; ElastiCache keeps a fast in-memory copy of what is read most.', 'Auroraは正となるデータを確実に残す。ElastiCacheはよく読まれるものの写しをメモリに置く。'],
  ['dynamodb', 'elasticache', 'DynamoDB is a durable database; ElastiCache is typically a cache in front of one, faster but disposable.', 'DynamoDBはデータを確実に残すデータベース。ElastiCacheはその手前に置くことが多いキャッシュで、速いが消えてもよいもの向き。'],
  ['dynamodb', 'opensearch', 'DynamoDB fetches items by exact key; OpenSearch finds documents by words, similarity and relevance.', 'DynamoDBは正確なキーで項目を取り出す。OpenSearchは単語や類似度、関連度でドキュメントを探す。'],
  ['elasticache', 'opensearch', 'ElastiCache returns a value you already know the key for; OpenSearch searches when you only know roughly what you want.', 'ElastiCacheはキーが分かっている値を返す。OpenSearchは、だいたいの手がかりから探し出す。'],
  // Security & observability
  ['iam', 'cognito', 'IAM authorizes builders and workloads to use AWS; Cognito signs in the customers of your app.', 'IAMは開発者やワークロードにAWSの利用を許可する。Cognitoはアプリの顧客をサインインさせる。'],
  ['iam', 'kms', 'IAM decides who may call an AWS API; KMS holds the keys and decides who may encrypt or decrypt with them.', 'IAMは誰がAWS APIを呼べるかを決める。KMSは鍵を持ち、それで誰が暗号化・復号できるかを決める。'],
  ['iam', 'secrets-manager', 'IAM roles give AWS access without any stored password; Secrets Manager stores passwords that other systems still require.', 'IAMロールはパスワードを持たずにAWSを使わせる。Secrets Managerは、他のシステムにまだ必要なパスワードを保管する。'],
  ['iam', 'cloudtrail', 'IAM decides whether an action is allowed; CloudTrail records that it was attempted.', 'IAMは操作を許すかどうかを決める。CloudTrailは操作があったことを記録する。'],
  ['kms', 'secrets-manager', 'KMS never hands you the key, it only uses it for you; Secrets Manager hands the stored value to your app.', 'KMSは鍵を渡さず、代わりに使ってくれるだけ。Secrets Managerは保管した値そのものをアプリに渡す。'],
  ['kms', 'cloudtrail', 'KMS performs and controls decryption; CloudTrail logs who asked for it.', 'KMSは復号を実行し、管理する。CloudTrailは誰がそれを求めたかを記録する。'],
  ['cognito', 'secrets-manager', 'Cognito manages the logins of many end users; Secrets Manager keeps the few credentials your app itself uses.', 'Cognitoは大勢の利用者のログインを管理する。Secrets Managerはアプリ自身が使う少数の認証情報を守る。'],
  ['waf', 'guardduty', 'WAF stands in the request path and blocks; GuardDuty watches logs from the side and alerts.', 'WAFは通り道に立って止める。GuardDutyは横からログを見張り、知らせる。'],
  ['waf', 'cloudfront', 'CloudFront delivers content; WAF attaches to it to filter malicious requests.', 'CloudFrontはコンテンツを配信する。WAFはそこに取り付けて、悪意あるリクエストを除く。'],
  ['guardduty', 'cloudtrail', 'CloudTrail records every action without judging it; GuardDuty analyzes such records and flags the suspicious ones.', 'CloudTrailは善悪を判断せずに操作を記録する。GuardDutyはその記録を分析し、怪しいものを知らせる。'],
  ['guardduty', 'cloudwatch', 'GuardDuty looks for attackers; CloudWatch looks for unhealthy systems against thresholds you set.', 'GuardDutyは攻撃者を探す。CloudWatchは、あなたが決めたしきい値でシステムの不調を探す。'],
  ['cloudwatch', 'cloudtrail', 'CloudWatch tells you how the system is performing; CloudTrail tells you who changed it.', 'CloudWatchはシステムの調子を教える。CloudTrailは誰が変更したかを教える。'],
  ['cloudwatch', 'xray', 'CloudWatch shows that latency rose; X-Ray shows which hop in the request caused it.', 'CloudWatchは遅延が増えたことを示す。X-Rayはリクエストのどの区間が原因かを示す。'],
  ['cloudwatch', 'opensearch', 'CloudWatch gathers AWS metrics and logs out of the box; OpenSearch is a search engine you feed and tune yourself.', 'CloudWatchはAWSのメトリクスとログを標準で集める。OpenSearchは自分でデータを入れて調整する検索エンジン。'],
  ['cloudtrail', 'xray', 'CloudTrail audits calls to the AWS API; X-Ray traces your users\' requests through your application.', 'CloudTrailはAWS APIへの操作を監査する。X-Rayは利用者のリクエストがアプリの中を通る様子を追う。'],
  ['xray', 'step-functions', 'X-Ray observes a request after the fact; Step Functions actively drives each step.', 'X-Rayはリクエストの足取りを観察する。Step Functionsは各ステップを自ら動かす。'],
  // Analytics & AI
  ['athena', 'redshift', 'Athena queries files in S3 on demand; Redshift keeps optimized tables ready for constant, complex BI queries.', 'AthenaはS3のファイルを必要なときに調べる。Redshiftは最適化した表を用意し、絶え間ない複雑なBIクエリに応える。'],
  ['athena', 'glue', 'Glue cleans and catalogs the data; Athena asks questions of it with SQL.', 'Glueはデータを整えて目録にする。AthenaはSQLでそのデータに問いかける。'],
  ['athena', 'opensearch', 'Athena runs SQL over files without indexing them; OpenSearch indexes first, then answers searches in near real time.', 'Athenaは索引なしでファイルにSQLを実行する。OpenSearchは先に索引を作り、ほぼリアルタイムで検索に答える。'],
  ['glue', 'redshift', 'Glue transforms the data on its way in; Redshift is the warehouse where it is analyzed.', 'Glueは運び込む途中でデータを変換する。Redshiftは運び込まれたデータを分析する倉庫。'],
  ['glue', 'batch', 'Glue is Spark-based ETL with a data catalog; AWS Batch runs any containerized job.', 'GlueはデータカタログつきのSparkベースのETL。AWS Batchはコンテナにしたジョブなら何でも動かす。'],
  ['glue', 'step-functions', 'Glue transforms the data; Step Functions coordinates jobs, including Glue jobs, in order.', 'Glueはデータを変換する。Step FunctionsはGlueも含むジョブを順番に進める。'],
  ['glue', 'kinesis-data-streams', 'Kinesis Data Streams carries records as they arrive; Glue reshapes and catalogs data for analysis.', 'Kinesis Data Streamsは届いたレコードを流す。Glueは分析のためにデータを整え、目録化する。'],
  ['bedrock', 'sagemaker', 'Bedrock lets you call ready-made foundation models by API; SageMaker lets you build, train and host your own.', 'Bedrockは既製の基盤モデルをAPIで呼ぶ。SageMakerは自分のモデルを作り、学習させ、公開する。'],
  ['bedrock', 'lambda', 'Bedrock supplies the model\'s answer; Lambda runs the code that asks for it.', 'Bedrockはモデルの答えを返す。Lambdaはそれを尋ねるコードを動かす。'],
  ['bedrock', 'opensearch', 'Bedrock generates text from a model; OpenSearch retrieves the documents that ground it, for example in RAG.', 'Bedrockはモデルで文章を生成する。OpenSearchはRAGなどで、その根拠になる文書を探す。'],
  ['sagemaker', 'batch', 'SageMaker includes tooling for the whole ML lifecycle; AWS Batch only runs the compute jobs you define.', 'SageMakerは機械学習の全工程の道具を備える。AWS Batchは定義された計算ジョブを実行するだけ。'],
  ['sagemaker', 'ec2', 'EC2 gives you a bare GPU server; SageMaker adds managed training, model registry and endpoints on top.', 'EC2は素のGPUサーバー。SageMakerは学習、モデル管理、エンドポイントまでマネージドで提供する。'],
  // Neighbours across families
  ['batch', 'step-functions', 'AWS Batch finds compute for a pile of similar jobs; Step Functions orders different steps into one process.', 'AWS Batchは大量のジョブに計算資源を割り当てる。Step Functionsは異なるステップを1つの流れに並べる。'],
  ['batch', 'sqs', 'SQS only holds messages for workers you run; AWS Batch also starts the compute and runs the jobs.', 'SQSはメッセージをためるだけで、ワーカーは自分で用意する。AWS Batchは計算資源の起動とジョブの実行まで行う。'],
  ['api-gateway', 'app-runner', 'API Gateway is a front door that forwards calls; App Runner runs the application that answers them.', 'API Gatewayは呼び出しを取り次ぐ入口。App Runnerはそれに答えるアプリを動かす場所。'],
  ['nlb', 'vpc', 'VPC is the private network itself; NLB is a load balancer placed inside it.', 'VPCはプライベートネットワークそのもの。NLBはその中に置くロードバランサー。'],
  ['route53', 'vpc', 'Route 53 turns names into addresses; VPC defines the address ranges and the routes between them.', 'Route 53は名前をアドレスに変える。VPCはアドレスの範囲と、その間の経路を決める。'],
  ['ebs', 'rds', 'EBS is a raw disk that knows nothing about your data; RDS is a managed database that stores its data on such disks.', 'EBSは中身を知らない生のディスク。RDSはそうしたディスクにデータを置く、マネージドなデータベース。'],
  ['efs', 'fargate', 'Fargate runs the containers; EFS gives them shared files that outlive any single task.', 'Fargateはコンテナを動かす。EFSは、タスクが終わっても残る共有ファイルを提供する。'],
  ['glue', 'sagemaker', 'Glue prepares and catalogs the data; SageMaker trains models on it.', 'Glueはデータを整えて目録にする。SageMakerはそのデータでモデルを学習させる。'],
];

export const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

export const PAIR_ROWS: readonly Row[] = rows;

export const PAIR_CONTRASTS: ReadonlyMap<string, Text> = new Map(
  rows.map(([a, b, en, ja]) => [pairKey(a, b), { en, ja }]),
);
