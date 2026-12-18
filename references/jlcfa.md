# 嘉立创 FA 选型和下载

只在要求型号或文件时执行相应步骤。保持普通购物查询只读。命令在技能根目录执行，文件路径使用用户指定的目录或当前任务的输出目录，传入绝对路径。以下为示例。

## 确定型号

从用户要求拆出系列、截面、行程或长度、材料、精度、加工方式和接口等硬条件。先用 search_parts 找系列及商品号，随后 view_part 核对型号和参数。已知完整订货号时直接搜索该型号。系列选型链接中的 codeModel 对应选型代号，productModel 是完整订货号。只依据官方选型规则及可选值组合，不能把推测的编码当成在售品。若型号尚不确定，按需求列候选和差异，不用最低价型号替代目标。

对官网已经给出 TXCJ-H6-2020 的 1 米示例，可据长度编码规则请求以下链接。型号不一致、未完成选型、缺少必要参数或页面跳转时停下。检查返回 model 与目标逐字相符、主要参数满足、计价行有效。根据页面返回值将价格写为每件或每米，不推断附件和运费。

```powershell
$url = 'https://www.jlcfa.com/serial/2021388190883.html?codeModel=TXCJ-H6-2020&productModel=TXCJ-H6-2020-L1000'
$model = 'TXCJ-H6-2020-L1000'
node scripts/read.mjs detail jlcfa $url
```

## 规格书

在用户要求官方技术文件时，脚本通过独立的临时无界面 Edge 打开公开商品页，匹配产品型号后调用“PDF图档”。不复用个人档案，不请求登录。仅接收 static.jlcfa.com 的 HTTPS PDF，验证文件头尾和哈希，不覆盖文件。用户限定只看已打开页时不能启动此流程。若页面没有 PDF、被限制或超时，明确说明，保留已核对的网页参数及来源。

```powershell
node scripts/fa-pdf.cjs $url $model 'D:\项目\选型\TXCJ-系列图纸.pdf'
```

核对 PDF 的型号行、版本、尺寸和公差，注明系列共用图纸的范围。不要把系列图纸标作特定长度的加工图。

## CAD 模型

须有明确下载请求，且 Edge 扩展版本至少 2.1。使用 `request_jlcfa_cad({item_url,model,format,existing_only})` 或以下命令，未指定格式时优先 STEP。允许的请求格式为 STEP、STP、SLDPRT、IGES、DXF、DWG，站点实际可提供的格式以当前型号为准。不要主动同意授权、消耗积分、支付、下单或触发安装插件。

```powershell
node scripts/cad.mjs $url $model STEP
node scripts/verify-cad.cjs $model 'D:\项目\选型\TXCJ-H6-2020-L1000.step'
```

- 记录请求起点，仅核对本次下载目录中新增、匹配目标型号的文件，不遍历用户其他资料。调用在常用 Edge 中打开官网模型入口，保留商品页供确认。遇 login 请用户自行登录嘉立创 FA。遇 choose_format、manual_required 时提示用户在官网弹窗处理，不反复请求。unavailable 表示页面当前没有可用按钮。sku_changed 表示实际型号不匹配。 
- opened 或 requested 只表示已操作入口，不能据此报告成功。只在文件存在、尺寸稳定、无临时扩展名、格式和型号检查通过后，按需复制到交付目录并提供链接。严禁运行下载包内的程序。压缩包先检查文件列表，按需仅提取预期格式，拒绝绝对路径、越界或符号链接。verify-cad 仅检查基础格式标志、型号线索和 SHA-256，不能证明几何正确。可用 CAD 解析器时复核包围盒、长度和关键安装尺寸。
- 未拿到文件就列出已完成和阻塞项，说明在 Edge 中的下一步。不要把生成的近似模型当作厂家原件。
