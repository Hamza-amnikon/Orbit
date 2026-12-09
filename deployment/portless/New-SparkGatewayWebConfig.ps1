param(
    [Parameter(Mandatory = $true)] [string] $SourceWebConfig,
    [Parameter(Mandatory = $true)] [string] $OutputWebConfig
)

$ErrorActionPreference = 'Stop'
$source = [System.IO.Path]::GetFullPath($SourceWebConfig)
$output = [System.IO.Path]::GetFullPath($OutputWebConfig)
if ($source -eq $output) { throw 'Use a separate output path; this script never edits the live configuration.' }

$services = [ordered]@{
    approval = 7128; employee = 7002; leave = 7206; onboarding = 5126
    policy = 7112; attendance = 7136; document = 7256; event = 7234
    payroll = 5111; permission = 7146; reimbursement = 7282; shift = 7292
    role = 7249; location = 7281; hierarchy = 7283; employeeType = 7084
    designation = 7241; department = 7240; employeeSync = 7205
    auth = 7278; advanceSalary = 5125
}

$document = [System.Xml.XmlDocument]::new()
$document.Load($source)
$rules = $document.SelectSingleNode('/configuration/system.webServer/rewrite/rules')
if (-not $rules) { throw 'Expected the existing IIS URL Rewrite rules in web.config.' }
$spaRule = $rules.SelectSingleNode("rule[@name='React SPA Routes']")
if (-not $spaRule) { throw 'Expected the existing React SPA Routes rule.' }
if ($rules.SelectSingleNode("rule[starts-with(@name, 'Spark gateway ')]")) {
    throw 'Gateway rules already exist; review the source configuration before generating another copy.'
}

function Add-GatewayRule {
    param([string] $Name, [string] $Pattern, [string] $Target, [bool] $ForwardHost)
    $rule = $document.CreateElement('rule')
    $rule.SetAttribute('name', "Spark gateway $Name")
    $rule.SetAttribute('stopProcessing', 'true')

    $match = $document.CreateElement('match')
    $match.SetAttribute('url', $Pattern)
    [void] $rule.AppendChild($match)

    if ($ForwardHost) {
        $variables = $document.CreateElement('serverVariables')
        foreach ($pair in @(@('HTTP_X_FORWARDED_HOST', '{HTTP_HOST}'), @('HTTP_X_FORWARDED_PROTO', 'https'))) {
            $variable = $document.CreateElement('set')
            $variable.SetAttribute('name', $pair[0])
            $variable.SetAttribute('value', $pair[1])
            [void] $variables.AppendChild($variable)
        }
        [void] $rule.AppendChild($variables)
    }

    $action = $document.CreateElement('action')
    $action.SetAttribute('type', 'Rewrite')
    $action.SetAttribute('url', $Target)
    $action.SetAttribute('appendQueryString', 'true')
    [void] $rule.AppendChild($action)
    [void] $rules.InsertBefore($rule, $spaRule)
}

foreach ($service in $services.Keys) {
    $port = $services[$service]
    Add-GatewayRule $service "^services/$service(?:/(.*))?$" "https://sparkapi.amnikontechnologies.com:$port/{R:1}" ($service -eq 'auth')
}
Add-GatewayRule 'OIDC callback' '^signin-oidc$' 'https://sparkapi.amnikontechnologies.com:7278/signin-oidc' $true
Add-GatewayRule 'auth continuation' '^api/auth/(.*)$' 'https://sparkapi.amnikontechnologies.com:7278/api/auth/{R:1}' $true

$document.Save($output)
Write-Output "Prepared $($services.Count + 2) gateway routes at $output (source unchanged)."
