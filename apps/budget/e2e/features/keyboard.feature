@desktop
Feature: Keyboard
  Everything can be reached from the keyboard. A leader key, Ctrl+A, starts a sequence from anywhere: N starts a
  transaction, G and a letter goes to a page. Every shortcut can be changed in Settings, and the change is kept with
  the person's preferences.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"

  Scenario: The leader key goes to a page or starts a transaction
    When I press the keys "Control+a g w"
    Then I see "Net worth"
    When I press the keys "Control+a n"
    Then a new transaction is being entered

  Scenario: A shortcut changed in Settings is the one that works
    When I go to "Settings"
    And I change the keys for "Go to net worth" to "Ctrl+a w"
    And I reload the page
    And I press the keys "Control+a w"
    Then I see "Net worth"

  Scenario: Panes and rows from the keyboard
    When I press the keys "Control+h j j Enter"
    Then I see "All Accounts"
    When I press the keys "Control+l Enter"
    Then a transaction is open for editing

  Scenario: The command palette goes anywhere by name
    When I press the keys "ControlOrMeta+Shift+p"
    And I type "net worth" and press Enter
    Then I see "Net worth"
    When I press the keys "ControlOrMeta+Shift+p"
    And I type "chequing" and press Enter
    Then I see "Chequing"

  Scenario: A transaction entered without the mouse
    When I press the keys "n"
    Then the cursor is in "Payee"
    When I type "Corner Store", then "Tab"
    And I type "ready", then "Tab"
    And I type "milk money", then "Tab Tab"
    And I type "12.50", then "Shift+Enter"
    Then I see "Corner Store"
    And I see "milk money"
