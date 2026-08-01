package com.example.llm.sizer.rider;

import com.intellij.openapi.project.Project;
import com.intellij.openapi.wm.ToolWindow;
import com.intellij.openapi.wm.ToolWindowFactory;
import com.intellij.ui.content.Content;
import com.intellij.ui.content.ContentFactory;
import javax.swing.*;

public class ToolWindowFactory implements ToolWindowFactory {
  @Override
  public void createToolWindowContent(Project project, ToolWindow toolWindow) {
    JPanel panel = new JPanel();
    panel.add(new JLabel("LLM Sizer Rider companion scaffold"));
    ContentFactory factory = ContentFactory.SERVICE.getInstance();
    Content content = factory.createContent(panel, "LLM Sizer", false);
    toolWindow.getContentManager().addContent(content);
  }
}
