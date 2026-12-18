using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.Web.Script.Serialization;

class Priority : Form {
  static readonly JavaScriptSerializer Json=new JavaScriptSerializer();
  static string node,script;
  static readonly string[] ids={"JLC","MSM","TB","1688","JD"};
  static readonly string[] names={"嘉立创 FA","米思米中国","淘宝 / 天猫","阿里巴巴 1688","京东"};
  public class Snapshot { public Dictionary<string,string[]> config {get;set;} public string revision {get;set;} }
  Snapshot data;
  ComboBox categories=new ComboBox();
  TextBox input=new TextBox();
  ListView channels=new ListView();
  Label status=new Label();
  string active=null;
  bool loading=false,dirty=false,testing=false;
  static string InvokeNode(string verb,string payload){
    var utf8=new UTF8Encoding(false);
    var start=new ProcessStartInfo(node,"\""+script+"\" "+verb){
      UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,
      RedirectStandardError=true,StandardOutputEncoding=utf8,StandardErrorEncoding=utf8};
    using(var p=Process.Start(start)){
      if(payload!=null){var raw=utf8.GetBytes(payload);p.StandardInput.BaseStream.Write(raw,0,raw.Length);}
      p.StandardInput.Close();
      string text=p.StandardOutput.ReadToEnd(),err=p.StandardError.ReadToEnd();
      p.WaitForExit();if(p.ExitCode!=0)throw new Exception(err.Trim());return text;
    }
  }
  Label TextAt(string s,int x,int y,int w,int h,float size,bool bold=false){
    var l=new Label{Text=s,AutoSize=false,TextAlign=ContentAlignment.MiddleLeft,Font=new Font("Microsoft YaHei UI",size,bold?FontStyle.Bold:FontStyle.Regular),ForeColor=Color.FromArgb(30,57,64)};
    l.SetBounds(x,y,w,h);Controls.Add(l);return l;
  }
  Button ActionAt(string s,int x,int y,int w,Action fn,bool main=false){
    var b=new Button{Text=s,FlatStyle=FlatStyle.Flat,BackColor=main?Color.FromArgb(9,108,94):Color.White,ForeColor=main?Color.White:Color.FromArgb(22,67,67),Cursor=Cursors.Hand};
    b.FlatAppearance.BorderColor=main?b.BackColor:Color.FromArgb(186,207,205);
    b.SetBounds(x,y,w,34);b.Click+=delegate{try{fn();}catch(Exception e){if(testing)throw;MessageBox.Show(this,e.Message,"设置没有保存");}};Controls.Add(b);return b;
  }
  void Edited(){if(loading)return;dirty=true;status.Text="有未保存的更改";}
  string[] Order(){return channels.Items.Cast<ListViewItem>().Where(x=>x.Checked).Select(x=>(string)x.Tag).ToArray();}
  void Store(){if(active!=null)data.config[active]=Order();}
  void Numbers(){int i=0;foreach(ListViewItem x in channels.Items){x.Text=x.Checked?"  "+(++i):"  —";x.ForeColor=x.Checked?Color.FromArgb(19,59,63):Color.Gray;}}
  void ShowCategory(string key){
    loading=true;active=key;channels.Items.Clear();
    var selected=key==null?new string[0]:data.config[key];
    foreach(var id in selected.Concat(ids.Except(selected))){
      var it=new ListViewItem(new[]{"",id,names[Array.IndexOf(ids,id)]}){Tag=id,Checked=selected.Contains(id)};
      channels.Items.Add(it);
    }
    channels.Enabled=key!=null;Numbers();loading=false;
    if(channels.Items.Count>0)channels.Items[0].Selected=true;
  }
  void RefreshNames(string select){
    loading=true;categories.Items.Clear();foreach(var k in data.config.Keys)categories.Items.Add(k);
    if(select!=null)categories.SelectedItem=select;
    loading=false;ShowCategory(select);
  }
  void Reorder(int delta){
    if(active==null||channels.SelectedIndices.Count!=1)return;
    int index=channels.SelectedIndices[0],target=index+delta;
    if(target<0||target>=channels.Items.Count)return;
    loading=true;var row=channels.Items[index];channels.Items.RemoveAt(index);channels.Items.Insert(target,row);
    row.Selected=true;row.Focused=true;channels.Focus();Numbers();loading=false;Edited();
  }
  void AddCategory(){
    string key=input.Text.Trim();
    if(key.Length==0||data.config.ContainsKey(key))throw new Exception("请填写新的品类名称。");
    Store();data.config[key]=new string[0];RefreshNames(key);input.Clear();Edited();
  }
  void SaveAll(){
    Store();
    var invalid=data.config.FirstOrDefault(x=>x.Value.Length==0);
    if(invalid.Key!=null)throw new Exception("请为“"+invalid.Key+"”勾选至少一个渠道。");
    InvokeNode("replace",Json.Serialize(data));data=Json.Deserialize<Snapshot>(InvokeNode("snapshot",null));
    dirty=false;status.Text="已保存，下次检索生效。";
  }
  Priority(bool test){
    testing=test;data=Json.Deserialize<Snapshot>(InvokeNode("snapshot",null));
    Text="材料选型助手  ·  渠道优先级";StartPosition=FormStartPosition.CenterScreen;
    Font=new Font("Microsoft YaHei UI",10);BackColor=Color.FromArgb(244,248,247);
    AutoScaleMode=AutoScaleMode.Dpi;AutoScaleDimensions=new SizeF(96,96);
    ClientSize=new Size(640,524);FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;
    TextAt("按品类设置搜索顺序",24,14,560,38,16,true);
    TextAt("从第 1 位开始查找。取消勾选即可跳过该渠道。",26,52,580,28,10);
    categories.DropDownStyle=ComboBoxStyle.DropDownList;categories.SetBounds(26,96,235,32);Controls.Add(categories);
    categories.SelectedIndexChanged+=delegate{if(!loading){Store();ShowCategory((string)categories.SelectedItem);}};
    input.SetBounds(274,96,210,32);Controls.Add(input);
    ActionAt("新增品类",496,92,116,AddCategory);
    TextAt("当前品类",26,127,250,24,9);TextAt("新名称，如电子 IT、紧固件",274,127,335,24,9);
    channels.View=View.Details;channels.CheckBoxes=true;channels.MultiSelect=false;channels.FullRowSelect=true;
    channels.HideSelection=false;channels.HeaderStyle=ColumnHeaderStyle.Nonclickable;channels.GridLines=false;
    channels.SmallImageList=new ImageList{ImageSize=new Size(1,39)};
    channels.Columns.Add("顺序",95);channels.Columns.Add("代码",100);channels.Columns.Add("渠道",235);
    channels.SetBounds(26,167,458,240);Controls.Add(channels);
    channels.ItemChecked+=delegate{if(!loading){Numbers();Edited();}};
    ActionAt("↑  上移",496,184,116,()=>Reorder(-1));
    ActionAt("↓  下移",496,231,116,()=>Reorder(1));
    ActionAt("移除品类",496,371,116,delegate{
      if(active==null||MessageBox.Show(this,"移除“"+active+"”的排序？保存后生效。","移除品类",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
      data.config.Remove(active);RefreshNames(data.config.Keys.FirstOrDefault());Edited();
    });
    TextAt("选中整行后用右侧按钮排序。临时指定平台时，按当次要求搜索。",26,413,590,34,9);
    status=TextAt("配置仅保存在本机。",26,466,340,34,10);
    ActionAt("关闭",379,466,100,()=>Close());ActionAt("保存所有品类",491,466,121,SaveAll,true);
    RefreshNames(data.config.Keys.FirstOrDefault());
    FormClosing+=delegate(object o,FormClosingEventArgs e){if(!testing&&dirty&&MessageBox.Show(this,"放弃尚未保存的更改？","关闭",MessageBoxButtons.YesNo)!=DialogResult.Yes)e.Cancel=true;};
  }
  void Test(){
    if(!Path.GetFileName(Environment.GetEnvironmentVariable("CODEX_HOME")??"").StartsWith("ui-test-"))throw new Exception("test folder required");
    CreateControl();channels.CreateControl();var handle=channels.Handle;
    if(active!="标准件"||Order()[0]!="JLC")throw new Exception("initial");
    channels.Items[0].Selected=true;Reorder(1);
    if(Order()[0]!="MSM")throw new Exception("move");
    input.Text="电子 IT";AddCategory();channels.Items[4].Checked=true;SaveAll();
    if(data.config["电子 IT"][0]!="JD"||data.config["标准件"][0]!="MSM")throw new Exception("save");
  }
  [STAThread] static int Main(string[] args){
    bool test=args.Length>2&&args[2]=="--test";
    try{
      node=args[0];script=args[1];Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
      using(var form=new Priority(test)){if(test)form.Test();else Application.Run(form);}return 0;
    }catch(Exception e){if(test)Console.Error.WriteLine(e.ToString());else MessageBox.Show(e.Message,"渠道优先级");return 1;}
  }
}
